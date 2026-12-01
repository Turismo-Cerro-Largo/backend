import { describeRoute } from "hono-openapi";
import { Hono } from "hono";
import { leerSesion, VerificarSessionRol } from "../../middleware/Session.js";
import * as servicio from "./archivos.service.js";

const app = new Hono();

app.get(
	"/publicos/:archivo",
	describeRoute({
		tags: ["archivos"],
		summary: "Consultar un archivo del catálogo",
		description:
			"Comprueba si el recurso es público o si la cuenta tiene permiso para verlo. Acceso: público.",
		security: [],
		responses: {
			200: { description: "Consulta u operación completada." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.redirect(
			await servicio.publico(contexto.req.param("archivo"), () => {
				return leerSesion(contexto);
			}),
			307,
		);
	},
);

app.get(
	"/publicos/seed/:archivo",
	describeRoute({
		tags: ["archivos"],
		summary: "Consultar un archivo del catálogo inicial",
		description:
			"Aplica la misma comprobación de visibilidad que los demás recursos. Acceso: público.",
		security: [],
		responses: {
			200: { description: "Consulta u operación completada." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.redirect(
			await servicio.seed(contexto.req.param("archivo"), () => {
				return leerSesion(contexto);
			}),
			307,
		);
	},
);

app.get(
	"/privados/:archivo",
	describeRoute({
		tags: ["archivos"],
		summary: "Consultar un documento privado",
		description:
			"Solo el administrador o el organizador propietario pueden acceder. Acceso: organizador propietario o administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	VerificarSessionRol(["ORGANIZADOR", "ADMINISTRADOR"]),
	async (contexto) => {
		const { contenido, tipo } = await servicio.privado(
			contexto.req.param("archivo"),
			contexto.get("sesion"),
		);
		return contexto.body(contenido, 200, {
			"Content-Type": tipo,
			"Cache-Control": "private, no-store",
			"X-Content-Type-Options": "nosniff",
		});
	},
);

export { app as ArchivosRoute };
