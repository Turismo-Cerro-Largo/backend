import "dotenv/config";
import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/configuracion/db.js";
import { crear_sesion } from "../src/middleware/Session.js";

const aislada =
	process.env.TURISTA_TEST_DB === process.env.DATABASE_NAME &&
	/^cerrolargo_turista_test_[a-z0-9]+$/.test(process.env.DATABASE_NAME || "");
describe.skipIf(!aislada)("marcador de categoría con MySQL y API", () => {
	const marca = randomUUID().slice(0, 8);
	const origen = (process.env.APP_ORIGINS || "http://localhost:5173").split(",")[0]!;
	const svg = '<svg viewBox="0 0 256 256" fill="currentColor"><path d="M24 24h180v180H24z"/></svg>';
	let admin: number, turista: number, categoria: number, ubicacion: number;
	let cookieAdmin = "",
		cookieTurista = "";
	async function sesion(id: number, rol: string) {
		const helper = new Hono();
		helper.get("/", async (c) => {
			await crear_sesion(c, { id, rol, tipo: "usuario" });
			return c.text("ok");
		});
		return (await helper.request("/")).headers.get("set-cookie")!.split(";")[0]!;
	}
	const form = (icono = svg, nombre = `Prueba ${marca}`) =>
		new URLSearchParams({ nombre, descripcion: "Categoría de prueba", icono, color: "#123abc" });
	const req = (path: string, method: string, body: BodyInit, cookie = cookieAdmin, json = false) =>
		app.request(path, {
			method,
			body,
			headers: {
				origin: origen,
				cookie,
				"content-type": json ? "application/json" : "application/x-www-form-urlencoded",
			},
		});
	beforeAll(async () => {
		admin = (
			await prisma.usuario.create({
				data: {
					nombres: "Admin",
					apellidos: "Prueba",
					email: `marcador.admin.${marca}@gmail.com`,
					rol: "ADMINISTRADOR",
				},
			})
		).id;
		turista = (
			await prisma.usuario.create({
				data: {
					nombres: "Turista",
					apellidos: "Prueba",
					email: `marcador.turista.${marca}@gmail.com`,
				},
			})
		).id;
		cookieAdmin = await sesion(admin, "ADMINISTRADOR");
		cookieTurista = await sesion(turista, "TURISTA");
	});
	afterAll(async () => {
		if (ubicacion) await prisma.ubicacion.delete({ where: { id: ubicacion } });
		if (categoria) await prisma.categoria.delete({ where: { id: categoria } });
		await prisma.usuario.deleteMany({ where: { id: { in: [admin, turista].filter(Boolean) } } });
		await prisma.$disconnect();
	});
	it("solo el administrador puede crear y obtener una preview", async () => {
		expect((await req("/api/categorias", "POST", form(), "")).status).toBe(401);
		expect((await req("/api/categorias", "POST", form(), cookieTurista)).status).toBe(403);
		expect(
			(
				await req(
					"/api/categorias/preview",
					"POST",
					JSON.stringify({ icono: svg }),
					cookieTurista,
					true,
				)
			).status,
		).toBe(403);
		const preview = await req(
			"/api/categorias/preview",
			"POST",
			JSON.stringify({ icono: svg.replace("<path", "<script>alert(1)</script><path") }),
			cookieAdmin,
			true,
		);
		expect(preview.status).toBe(200);
		expect((await preview.json()).icono).not.toContain("<script");
		expect(preview.headers.get("cache-control")).toContain("no-store");
	});
	it("crea, guarda el SVG limpio y lo sirve como imagen pública cacheable", async () => {
		const creada = await req("/api/categorias", "POST", form());
		expect(creada.status).toBe(201);
		categoria = (await creada.json()).id;
		const respuesta = await app.request(`/api/categorias/${categoria}`);
		const detalle = await respuesta.json();
		expect(detalle.color).toBe("#123abc");
		expect(detalle.icono).toContain("#ffffff");
		expect(detalle.icono_url).toMatch(
			new RegExp(`/api/categorias/${categoria}/prueba-${marca}\\.svg\\?v=[a-f0-9]{16}`),
		);
		const imagen = await app.request(detalle.icono_url);
		expect(imagen.status).toBe(200);
		expect(imagen.headers.get("content-type")).toContain("image/svg+xml");
		expect(imagen.headers.get("content-security-policy")).toContain("default-src 'none'");
		expect(imagen.headers.get("cache-control")).toContain("immutable");
		expect(await imagen.text()).toBe(detalle.icono);
		const sinCambios = await app.request(detalle.icono_url, {
			headers: { "if-none-match": imagen.headers.get("etag")! },
		});
		expect(sinCambios.status).toBe(304);
		const lista = await (await app.request("/api/categorias")).json();
		const publicada = lista.categorias.find((c: { id: number }) => c.id === categoria);
		expect(publicada.icono).toBeUndefined();
		expect(publicada.icono_url).toBe(detalle.icono_url);
	});
	it("editar modifica nombre, color y versión; rechaza ediciones de turistas", async () => {
		expect((await req(`/api/categorias/${categoria}`, "PUT", form(), cookieTurista)).status).toBe(
			403,
		);
		const anterior = await (await app.request(`/api/categorias/${categoria}`)).json();
		const datos = form(
			'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>',
			`Editada ${marca}`,
		);
		datos.set("color", "#abcdef");
		expect((await req(`/api/categorias/${categoria}`, "PUT", datos)).status).toBe(200);
		const nueva = await (await app.request(`/api/categorias/${categoria}`)).json();
		expect(nueva.icono_url).not.toBe(anterior.icono_url);
		expect(nueva.icono_url).toContain("editada-");
		expect(nueva.color).toBe("#abcdef");
		const vieja = await app.request(anterior.icono_url);
		expect(vieja.headers.get("cache-control")).not.toContain("immutable");
	});
	it("la API del mapa entrega URL y color, sin repetir el SVG en cada lugar", async () => {
		ubicacion = (
			await prisma.ubicacion.create({
				data: {
					nombre: `Lugar ${marca}`,
					descripcion: "Prueba",
					localidad: "Melo",
					latitud: -32.37,
					longitud: -54.17,
					id_categoria: categoria,
				},
			})
		).id;
		const mapa = await (await app.request("/api/mapa/lugares")).json();
		const lugar = mapa.lugares.find((l: { id: number }) => l.id === ubicacion);
		expect(lugar.categoria.color).toBe("#abcdef");
		expect(lugar.categoria.icono_url).toContain(`/api/categorias/${categoria}/editada-`);
		expect(lugar.categoria.icono).toBeUndefined();
		const ficha = await (await app.request(`/api/lugares/${ubicacion}`)).json();
		expect(ficha.lugar.categoria.icono_url).toBe(lugar.categoria.icono_url);
	});
	it("rechaza un SVG vacío y colores inválidos aunque se saltee el navegador", async () => {
		const datos = form();
		datos.set("color", "red");
		expect((await req(`/api/categorias/${categoria}`, "PUT", datos)).status).toBe(400);
		datos.set("color", "#123456");
		datos.set("icono", '<svg viewBox="0 0 24 24"><script>alert(1)</script></svg>');
		expect((await req(`/api/categorias/${categoria}`, "PUT", datos)).status).toBe(400);
	});
});
