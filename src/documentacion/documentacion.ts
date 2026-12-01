import { swaggerUI } from "@hono/swagger-ui";
import type { Hono } from "hono";
import { openAPIRouteHandler } from "hono-openapi";
import { origenRecuperacion } from "../app/auth/correo.js";
import { UnauthorizedError } from "../configuracion/AppError.js";
import { leerSesion, RequerirAdministrador } from "../middleware/Session.js";

/** Registra Swagger y el contrato OpenAPI sin modificar los endpoints de la aplicación. */
export function registrarDocumentacion(app: Hono) {
	app.use("/api/docs", async (contexto, siguiente) => {
		contexto.header("Cache-Control", "private, no-store");
		contexto.header("X-Robots-Tag", "noindex, nofollow");
		try {
			await leerSesion(contexto);
		} catch (error) {
			if (error instanceof UnauthorizedError) {
				return contexto.redirect(`${origenRecuperacion()}/login`, 302);
			}
			throw error;
		}
		await siguiente();
	});
	app.use("/api/openapi.json", async (contexto, siguiente) => {
		contexto.header("Cache-Control", "private, no-store");
		contexto.header("X-Robots-Tag", "noindex, nofollow");
		await siguiente();
	});
	app.use("/api/docs", RequerirAdministrador);
	app.use("/api/openapi.json", RequerirAdministrador);

	app.get(
		"/api/openapi.json",
		openAPIRouteHandler(app, {
			excludeStaticFile: false,
			exclude: ["/api/docs", "/api/openapi.json"],
			documentation: {
				openapi: "3.1.0",
				info: {
					title: "Cerro Largo 360 · API",
					version: "1.0.0",
					description:
						"Referencia de la API para turistas, organizadores y administradores. " +
						"Cada sección indica qué hace la ruta y qué cuenta puede utilizarla. " +
						"La sesión se envía en una cookie HttpOnly; nunca pegues contraseñas reales en ejemplos. " +
						"Swagger permite probar consultas GET. Para modificar datos, usá los formularios del sitio: " +
						"conservan la validación de origen, Turnstile y las cargas de archivos. " +
						"Las reglas personalizadas de Zod también se comprueban en el servicio aunque no se puedan expresar en JSON Schema.",
				},
				servers: [{ url: "/", description: "Este mismo backend" }],
				components: {
					securitySchemes: {
						sesion: { type: "apiKey", in: "cookie", name: "session" },
					},
				},
			},
		}),
	);

	app.get(
		"/api/docs",
		swaggerUI({
			title: "Documentación API · Cerro Largo 360",
			version: "5.36.0",
			url: "/api/openapi.json",
			filter: true,
			docExpansion: "none",
			deepLinking: true,
			validatorUrl: "",
			supportedSubmitMethods: ["get"],
		}),
	);
}
