import "dotenv/config";
import { afterAll, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { UnauthorizedError } from "../src/configuracion/AppError.js";
import * as sesiones from "../src/app/sesiones/sesiones.service.js";

// La documentación no necesita una base real: simulamos solo la lectura de la sesión.
const lectura = vi.spyOn(sesiones, "leer").mockImplementation(async (id) => {
	if (id === "administrador-de-prueba") {
		return { id: "1", tipo: "usuario", rol: "ADMINISTRADOR" };
	}
	if (id === "turista-de-prueba") {
		return { id: "2", tipo: "usuario", rol: "TURISTA" };
	}
	throw new UnauthorizedError();
});

function consultarDocumento() {
	return app.request("/api/openapi.json", {
		headers: { cookie: "session=administrador-de-prueba" },
	});
}

afterAll(() => lectura.mockRestore());

describe("documentación de la API", () => {
	it("genera OpenAPI a partir de las rutas sin consultar la base", async () => {
		const respuesta = await consultarDocumento();
		expect(respuesta.status).toBe(200);
		const documento = await respuesta.json();
		expect(documento.openapi).toBe("3.1.0");
		expect(documento.info.title).toContain("Cerro Largo 360");
		expect(documento.paths["/api/auth/login"].post.summary).toContain("Iniciar sesión");
		expect(documento.paths["/api/admin/usuarios"].post.security).toEqual([{ sesion: [] }]);
		expect(documento.paths["/api/eventos"].get.security).toEqual([]);
		expect(documento.paths["/api/docs"]).toBeUndefined();
		expect(respuesta.headers.get("cache-control")).toContain("no-store");
	});

	it("documenta cada operación montada, sin duplicar identificadores", async () => {
		const documento = await (await consultarDocumento()).json();
		const operaciones = new Set<string>();
		for (const ruta of app.routes) {
			if (ruta.method === "ALL" || ["/api/docs", "/api/openapi.json"].includes(ruta.path)) {
				continue;
			}
			const camino = ruta.path.replace(/:([A-Za-z_][A-Za-z_0-9]*)(?:\{[^}]*\})?/g, "{$1}");
			const operacion = documento.paths[camino]?.[ruta.method.toLowerCase()];
			expect(operacion?.summary, `${ruta.method} ${camino}`).toBeTruthy();
		}
		for (const camino of Object.values(documento.paths) as Record<
			string,
			{ operationId?: string }
		>[]) {
			for (const operacion of Object.values(camino)) {
				if (!operacion.operationId) continue;
				expect(operaciones.has(operacion.operationId)).toBe(false);
				operaciones.add(operacion.operationId);
			}
		}
	});

	it("expone los campos del formulario de login desde Zod", async () => {
		const documento = await (await consultarDocumento()).json();
		const cuerpo = documento.paths["/api/auth/login"].post.requestBody;
		const esquema = cuerpo.content["multipart/form-data"].schema;
		expect(esquema.properties).toHaveProperty("email");
		expect(esquema.properties).toHaveProperty("password");
		expect(esquema.required).toContain("turnstileToken");
	});

	it("muestra Swagger sin enviar el contrato a un validador externo", async () => {
		const respuesta = await app.request("/api/docs", {
			headers: { cookie: "session=administrador-de-prueba" },
		});
		const html = await respuesta.text();
		expect(respuesta.status).toBe(200);
		expect(html).toContain("/api/openapi.json");
		expect(html).toMatch(/validatorUrl:\s*""/);
	});

	it("redirige al login al abrir Swagger sin sesión", async () => {
		const respuesta = await app.request("/api/docs");
		expect(respuesta.status).toBe(302);
		expect(new URL(respuesta.headers.get("location")!).pathname).toBe("/login");
		expect(respuesta.headers.get("cache-control")).toContain("no-store");
		expect((await app.request("/api/openapi.json")).status).toBe(401);
	});

	it("impide a los turistas acceder a la documentación", async () => {
		for (const ruta of ["/api/docs", "/api/openapi.json"]) {
			const respuesta = await app.request(ruta, {
				headers: { cookie: "session=turista-de-prueba" },
			});
			expect(respuesta.status).toBe(403);
		}
	});

	it("reutiliza una sola lectura de sesión al abrir Swagger", async () => {
		lectura.mockClear();
		await app.request("/api/docs", {
			headers: { cookie: "session=administrador-de-prueba" },
		});
		expect(lectura).toHaveBeenCalledTimes(1);
	});
});
