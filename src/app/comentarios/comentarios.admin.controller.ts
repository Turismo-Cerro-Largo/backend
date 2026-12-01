import { describeRoute } from "hono-openapi";
import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import * as servicio from "./comentarios.admin.service.js";

const app = new Hono();

app.use("*", RequerirAdministrador);

app.use("*", async (contexto, siguiente) => {
	await servicio.verificarCuenta(contexto.get("sesion"));
	await siguiente();
});

app.get(
	"/",
	describeRoute({
		tags: ["comentarios"],
		summary: "Listar comentarios para moderación",
		description: "Aplica los filtros del panel administrativo. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		return contexto.json(await servicio.listar(contexto.req.query()));
	},
);

app.get(
	"/:id",
	describeRoute({
		tags: ["comentarios"],
		summary: "Consultar un comentario",
		description: "Devuelve la ficha disponible para el moderador. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.json(await servicio.detalle(contexto.req.param("id")));
	},
);

app.patch(
	"/:id/estado",
	describeRoute({
		tags: ["comentarios"],
		summary: "Publicar u ocultar un comentario",
		description: "Comprueba los estados permitidos antes de actualizarlo. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		return contexto.json(
			await servicio.cambiarEstado(
				contexto.req.param("id"),
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
		);
	},
);

export { app as AdminComentariosRoute };
