import "dotenv/config";
import { randomUUID, createHash } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/configuracion/db.js";
import { formularioTurnstile, simularTurnstile } from "./turnstile.helper.js";

const aislada =
	process.env.TURISTA_TEST_DB === process.env.DATABASE_NAME &&
	/^cerrolargo_turista_test_[a-z0-9]+$/.test(process.env.DATABASE_NAME || "");
describe.skipIf(!aislada)("sesiones del servidor con MySQL", () => {
	simularTurnstile();
	const email = `sesion.${randomUUID().slice(0, 8)}@gmail.com`;
	const origin = (process.env.APP_ORIGINS || "http://localhost:5173").split(",")[0]!;
	let id: number;
	beforeAll(async () => {
		id = (
			await prisma.usuario.create({
				data: {
					nombres: "Sesion",
					apellidos: "Prueba",
					email,
					passhash: await hash("PruebaSesion2026"),
					email_verificado: true,
				},
			})
		).id;
	});
	afterAll(async () => {
		if (id) await prisma.usuario.delete({ where: { id } });
		await prisma.$disconnect();
	});
	async function login(anterior?: string) {
		const body = formularioTurnstile("login");
		body.set("email", email);
		body.set("password", "PruebaSesion2026");
		const respuesta = await app.request("/api/auth/login", {
			method: "POST",
			headers: { origin, ...(anterior ? { cookie: anterior } : {}) },
			body,
		});
		expect(respuesta.status).toBe(200);
		const cookie = respuesta.headers.get("set-cookie")!.split(";")[0]!;
		const id_hash = createHash("sha256").update(cookie.slice("session=".length)).digest("hex");
		return { cookie, id_hash };
	}
	it("login, check y logout guardan fechas y revocan la cookie en el servidor", async () => {
		const { cookie, id_hash } = await login();
		const creada = await prisma.sesion.findUniqueOrThrow({ where: { id_hash } });
		expect(creada.id_usuario).toBe(id);
		expect(creada.autenticada_en).toEqual(creada.creado_en);
		expect(creada.expira_en.getTime() - creada.creado_en.getTime()).toBe(604800000);
		const check = await app.request("/api/auth/check", { headers: { cookie } });
		expect(check.status).toBe(200);
		expect((await check.json()).rol).toBe("TURISTA");
		const verificada = await prisma.sesion.findUniqueOrThrow({ where: { id_hash } });
		expect(verificada.verificada_en.getTime()).toBeGreaterThanOrEqual(
			creada.verificada_en.getTime(),
		);
		expect(
			(await app.request("/api/auth/logout", { method: "POST", headers: { cookie, origin } }))
				.status,
		).toBe(200);
		expect(
			(await prisma.sesion.findUniqueOrThrow({ where: { id_hash } })).revocada_en,
		).not.toBeNull();
		expect((await app.request("/api/auth/check", { headers: { cookie } })).status).toBe(401);
	});
	it("otro login rota y revoca el ID anterior de forma persistente", async () => {
		const primera = await login();
		const segunda = await login(primera.cookie);
		expect(segunda.cookie).not.toBe(primera.cookie);
		expect(
			(await prisma.sesion.findUniqueOrThrow({ where: { id_hash: primera.id_hash } })).revocada_en,
		).not.toBeNull();
		expect(
			(await app.request("/api/auth/check", { headers: { cookie: primera.cookie } })).status,
		).toBe(401);
		expect(
			(await app.request("/api/auth/check", { headers: { cookie: segunda.cookie } })).status,
		).toBe(200);
	});
	it("vencimiento y recuperación de contraseña impiden reutilizar una sesión", async () => {
		const vencida = await login();
		await prisma.sesion.update({
			where: { id_hash: vencida.id_hash },
			data: { expira_en: new Date(0) },
		});
		expect(
			(await app.request("/api/auth/check", { headers: { cookie: vencida.cookie } })).status,
		).toBe(401);
		const activa = await login();
		await prisma.usuario.update({
			where: { id },
			data: { passhash: await hash("PruebaSesion2026") },
		});
		expect(
			(await app.request("/api/auth/check", { headers: { cookie: activa.cookie } })).status,
		).toBe(401);
	});
	it("eliminar la cuenta elimina sus sesiones por cascada", async () => {
		const { cookie } = await login();
		expect(await prisma.sesion.count({ where: { id_usuario: id } })).toBeGreaterThan(0);
		await prisma.usuario.delete({ where: { id } });
		expect(await prisma.sesion.count({ where: { id_usuario: id } })).toBe(0);
		expect((await app.request("/api/auth/check", { headers: { cookie } })).status).toBe(401);
		id = 0;
	});
});
