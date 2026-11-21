import { createHash } from "node:crypto";
import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Sesion } from "../src/configuracion/generated/prisma/client.js";

const mocks = vi.hoisted(() => ({
	filas: new Map<string, Sesion>(),
	usuario: {
		id: 1,
		rol: "TURISTA",
		passhash: "hash-inicial",
		email_verificado: true,
		estado_acceso: "ACTIVO",
		version_sesion: 0,
	},
	organizador: {
		id: 2,
		passhash: "hash-org",
		email_verificado: true,
		estado_acceso: "ACTIVO",
		version_sesion: 0,
	},
	crear: vi.fn(),
	buscar: vi.fn(),
	registrarVerificacion: vi.fn(),
	revocar: vi.fn(),
}));
vi.mock("../src/configuracion/env.js", () => ({
	env: { COOKIE_SECRET: "secreto-de-pruebas-de-sesion-no-produccion", NODE_ENV: "production" },
}));
vi.mock("../src/app/sesiones/sesiones.repository.js", () => mocks);
vi.mock("../src/app/usuarios/usuarios.repository.js", () => ({
	findUnique: vi.fn(async () => mocks.usuario),
}));
vi.mock("../src/app/organizadores/organizadores.repository.js", () => ({
	findUnique: vi.fn(async () => mocks.organizador),
	findFirst: vi.fn(async () => ({ id: 2 })),
}));

import { AppError } from "../src/configuracion/AppError.js";
import {
	crear_sesion,
	cerrar_sesion,
	leerSesion,
	RequerirAdministrador,
} from "../src/middleware/Session.js";

const app = new Hono();
app.onError((error, c) =>
	c.json(
		{ message: error.message },
		error instanceof AppError ? (error.statusCode as 401 | 403) : 500,
	),
);
app.post("/login/:tipo", async (c) => {
	await crear_sesion(c, {
		tipo: c.req.param("tipo"),
		id: c.req.param("tipo") === "usuario" ? 1 : 2,
		rol: "IGNORADO",
	});
	return c.json({ ok: true });
});
app.get("/check", async (c) => c.json(await leerSesion(c)));
app.get("/doble", async (c) => {
	await leerSesion(c);
	return c.json(await leerSesion(c));
});
app.get("/admin", RequerirAdministrador, (c) => c.text("ok"));
app.post("/logout", async (c) => {
	await cerrar_sesion(c);
	return c.json({ ok: true });
});
const hash = (valor: string) => createHash("sha256").update(valor).digest("hex");
async function login(tipo = "usuario", anterior?: string) {
	const respuesta = await app.request(`/login/${tipo}`, {
		method: "POST",
		headers: anterior ? { cookie: anterior } : undefined,
	});
	expect(respuesta.status).toBe(200);
	return { cookie: respuesta.headers.get("set-cookie")!.split(";")[0]!, respuesta };
}

beforeEach(() => {
	vi.clearAllMocks();
	mocks.filas.clear();
	Object.assign(mocks.usuario, {
		rol: "TURISTA",
		passhash: "hash-inicial",
		email_verificado: true,
		estado_acceso: "ACTIVO",
		version_sesion: 0,
	});
	Object.assign(mocks.organizador, { estado_acceso: "ACTIVO", version_sesion: 0 });
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date("2026-11-21T19:00:00Z"));
	mocks.crear.mockImplementation(async (data, anterior) => {
		const previa = mocks.filas.get(anterior);
		if (previa) previa.revocada_en = new Date();
		const fila = { revocada_en: null, ...data };
		mocks.filas.set(data.id_hash, fila);
		return fila;
	});
	mocks.buscar.mockImplementation(async (id) => mocks.filas.get(id) || null);
	mocks.registrarVerificacion.mockImplementation(async (id, ahora) => {
		const fila = mocks.filas.get(id);
		if (!fila || fila.revocada_en || fila.expira_en <= ahora) return { count: 0 };
		fila.verificada_en = ahora;
		return { count: 1 };
	});
	mocks.revocar.mockImplementation(async (id, ahora) => {
		const fila = mocks.filas.get(id);
		if (fila && !fila.revocada_en) fila.revocada_en = ahora;
		return { count: fila ? 1 : 0 };
	});
});
afterEach(() => vi.useRealTimers());

describe("sesión opaca del servidor", () => {
	it("solo envía un ID aleatorio, guarda su hash y registra las fechas del login", async () => {
		const { cookie, respuesta } = await login();
		const token = cookie.slice("session=".length);
		expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(respuesta.headers.get("set-cookie")).toMatch(/HttpOnly/);
		expect(respuesta.headers.get("set-cookie")).toMatch(/Secure/);
		expect(respuesta.headers.get("set-cookie")).toContain("SameSite=Lax");
		const fila = mocks.filas.get(hash(token))!;
		expect(fila.id_usuario).toBe(1);
		expect(fila.id_organizador).toBeNull();
		expect(fila.creado_en).toEqual(new Date());
		expect(fila.autenticada_en).toEqual(new Date());
		expect(fila.verificada_en).toEqual(new Date());
		expect(fila.expira_en.getTime() - Date.now()).toBe(7 * 24 * 60 * 60 * 1000);
		expect(JSON.stringify(fila)).not.toContain(token);
	});
	it("actualiza la última verificación sin renovar el vencimiento y consulta solo una vez por petición", async () => {
		const { cookie } = await login();
		const fila = [...mocks.filas.values()][0]!;
		const expira = fila.expira_en;
		vi.setSystemTime(new Date(Date.now() + 10000));
		const respuesta = await app.request("/doble", { headers: { cookie } });
		expect(await respuesta.json()).toEqual({ tipo: "usuario", id: "1", rol: "TURISTA" });
		expect(mocks.buscar).toHaveBeenCalledTimes(1);
		expect(mocks.registrarVerificacion).toHaveBeenCalledTimes(1);
		expect(fila.verificada_en).toEqual(new Date());
		expect(fila.expira_en).toEqual(expira);
	});
	it("revoca la sesión en logout y rechaza una copia de la cookie", async () => {
		const { cookie } = await login();
		const fila = [...mocks.filas.values()][0]!;
		const respuesta = await app.request("/logout", { method: "POST", headers: { cookie } });
		expect(respuesta.status).toBe(200);
		expect(respuesta.headers.get("set-cookie")).toContain("Max-Age=0");
		expect(fila.revocada_en).toEqual(new Date());
		expect((await app.request("/check", { headers: { cookie } })).status).toBe(401);
	});
	it("rechaza tokens inventados y cookies del sistema anterior", async () => {
		for (const cookie of [
			"session=usuario:1:ADMINISTRADOR:9999999999:firma",
			"session=" + "a".repeat(43),
			"session=invalida",
		]) {
			expect((await app.request("/check", { headers: { cookie } })).status).toBe(401);
		}
	});
	it("vence a los siete días aunque el navegador conserve la cookie", async () => {
		const { cookie } = await login();
		vi.setSystemTime(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
		expect((await app.request("/check", { headers: { cookie } })).status).toBe(401);
	});
	it.each(["passhash", "version_sesion"] as const)(
		"revoca sesiones si cambia %s",
		async (campo) => {
			const { cookie } = await login();
			if (campo === "passhash") mocks.usuario.passhash = "nueva-clave-hasheada";
			else mocks.usuario.version_sesion++;
			expect((await app.request("/check", { headers: { cookie } })).status).toBe(401);
			expect([...mocks.filas.values()][0]!.revocada_en).not.toBeNull();
		},
	);
	it("bloquear una cuenta invalida su sesión incluso después de desbloquearla", async () => {
		const { cookie } = await login();
		mocks.usuario.estado_acceso = "BLOQUEADO";
		expect((await app.request("/check", { headers: { cookie } })).status).toBe(403);
		mocks.usuario.estado_acceso = "ACTIVO";
		expect((await app.request("/check", { headers: { cookie } })).status).toBe(401);
	});
	it("los permisos salen del rol actual de la base", async () => {
		const { cookie } = await login();
		expect((await app.request("/admin", { headers: { cookie } })).status).toBe(403);
		mocks.usuario.rol = "ADMINISTRADOR";
		expect((await app.request("/admin", { headers: { cookie } })).status).toBe(200);
	});
	it("genera otro ID en cada login y revoca la sesión sustituida", async () => {
		const primera = await login();
		const segunda = await login("usuario", primera.cookie);
		expect(segunda.cookie).not.toBe(primera.cookie);
		expect((await app.request("/check", { headers: { cookie: primera.cookie } })).status).toBe(401);
		expect((await app.request("/check", { headers: { cookie: segunda.cookie } })).status).toBe(200);
	});
	it("mantiene separadas las sesiones de los organizadores", async () => {
		const { cookie } = await login("organizador");
		const fila = [...mocks.filas.values()][0]!;
		expect(fila.id_usuario).toBeNull();
		expect(fila.id_organizador).toBe(2);
		expect(await (await app.request("/check", { headers: { cookie } })).json()).toEqual({
			tipo: "organizador",
			id: "2",
			rol: "ORGANIZADOR",
		});
	});
	it("rechaza una revocación que ocurre entre la lectura y la verificación", async () => {
		const { cookie } = await login();
		mocks.registrarVerificacion.mockResolvedValueOnce({ count: 0 });
		expect((await app.request("/check", { headers: { cookie } })).status).toBe(401);
	});
});
