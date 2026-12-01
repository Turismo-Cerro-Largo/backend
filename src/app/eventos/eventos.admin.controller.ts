import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { eventos_estado_scheme } from "./eventos.scheme.js";
import * as eventos from "./eventos.service.js";
import { type Context, Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";

const app = new Hono();
app.use("*", RequerirAdministrador);

app.get(
	"/",
	describeRoute({
		tags: ["eventos"],
		summary: "Listar eventos para administración",
		description:
			"Incluye los estados de moderación y los filtros del panel. Acceso: administrador.",
		security: [{ sesion: [] }],
		parameters: [
			{
				name: "buscar",
				in: "query",
				description: "Texto para buscar un evento.",
				schema: { type: "string" },
			},
			{
				name: "estado",
				in: "query",
				description: "Estado de moderación.",
				schema: { type: "string" },
			},
			{
				name: "offset",
				in: "query",
				description: "Cantidad de eventos que se omiten.",
				schema: { type: "string" },
			},
			{
				name: "limit",
				in: "query",
				description: "Cantidad máxima de resultados.",
				schema: { type: "string" },
			},
		],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		return contexto.json(await eventos.listarAdmin(contexto.req.query()));
	},
);
app.get(
	"/calendario",
	describeRoute({
		tags: ["eventos"],
		summary: "Consultar el calendario administrativo",
		description: "Filtra los eventos por mes, estado o texto. Acceso: administrador.",
		security: [{ sesion: [] }],
		parameters: [
			{
				name: "mes",
				in: "query",
				description: "Mes del calendario, YYYY-MM.",
				schema: { type: "string" },
			},
			{
				name: "estado",
				in: "query",
				description: "Estado de moderación.",
				schema: { type: "string" },
			},
			{
				name: "buscar",
				in: "query",
				description: "Texto para buscar un evento.",
				schema: { type: "string" },
			},
		],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		return contexto.json(await eventos.calendarioAdmin(contexto.req.query()));
	},
);
app.get(
	"/:id",
	describeRoute({
		tags: ["eventos"],
		summary: "Consultar la ficha administrativa de un evento",
		description: "Incluye la información necesaria para moderarlo. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.json(await eventos.detalleAdmin(contexto.req.param("id")));
	},
);

/** Lee la peticion HTTP y delega la moderacion en el servicio de eventos. */
async function cambiarEstadoEvento(contexto: Context) {
	return contexto.json(
		await eventos.cambiarEstado(
			await contexto.req.json().catch(() => {
				return null;
			}),
			contexto.req.param("id") ?? "",
		),
	);
}

app.patch(
	"/:id/estado",
	describeRoute({
		tags: ["eventos"],
		summary: "Cambiar el estado de un evento",
		description:
			"Permite publicar o rechazar, incluso si ya fue aceptado; aplica las reglas de moderación. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(eventos_estado_scheme),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	cambiarEstadoEvento,
);
app.delete(
	"/:id",
	describeRoute({
		tags: ["eventos"],
		summary: "Eliminar un evento como administrador",
		description: "Elimina el evento y limpia sus archivos asociados. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			204: { description: "Operación completada, sin cuerpo de respuesta." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		await eventos.eliminarAdmin(contexto.req.param("id"));
		return contexto.body(null, 204);
	},
);

const legacy = new Hono();
legacy.patch(
	"/:id/estado",
	describeRoute({
		tags: ["eventos"],
		summary: "Cambiar el estado de un evento",
		description:
			"Permite publicar o rechazar, incluso si ya fue aceptado; aplica las reglas de moderación. Acceso: administrador.",
		security: [{ sesion: [] }],
		deprecated: true,
		requestBody: documentarCuerpo(eventos_estado_scheme),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	cambiarEstadoEvento,
);

export { app as AdminEventosRoute, legacy as EventosAdminLegacyRoute };
