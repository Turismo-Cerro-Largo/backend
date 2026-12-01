import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { z } from "zod";
import { eventos_formulario_scheme } from "./eventos.scheme.js";
import * as eventos from "./eventos.service.js";
import { Hono } from "hono";
import {
	VerificarSessionRolVerificada,
	RequerirOrganizadorAprobado,
} from "../../middleware/Session.js";
import { ArchivosPublicos } from "../../middleware/Archivos.js";
import { bodyLimitado } from "../../middleware/Limit.js";

const app = new Hono();

app.get(
	"/",
	describeRoute({
		tags: ["eventos"],
		summary: "Consultar los eventos publicados",
		description:
			"Permite filtrar por texto, fechas y varias categorías, con paginación. Las fechas de filtro corresponden al horario de Uruguay. Acceso: público.",
		security: [],
		parameters: [
			{
				name: "buscar",
				in: "query",
				description: "Texto del título o lugar.",
				schema: { type: "string" },
			},
			{
				name: "desde",
				in: "query",
				description: "Primer día del intervalo, YYYY-MM-DD en Uruguay.",
				schema: { type: "string" },
			},
			{
				name: "hasta",
				in: "query",
				description: "Último día del intervalo, YYYY-MM-DD en Uruguay.",
				schema: { type: "string" },
			},
			{
				name: "categoria",
				in: "query",
				description: "ID de categoría; puede repetirse o separar varios IDs por comas.",
				schema: { type: "string" },
			},
			{ name: "pagina", in: "query", description: "Página, desde 1.", schema: { type: "string" } },
			{
				name: "limit",
				in: "query",
				description: "Cantidad de eventos, de 1 a 100.",
				schema: { type: "string" },
			},
			{
				name: "offset",
				in: "query",
				description: "Cantidad de eventos que se omiten; reemplaza el cálculo por página.",
				schema: { type: "string" },
			},
		],
		responses: { 200: { description: "Consulta u operación completada." } },
	}),
	async (contexto) => {
		return contexto.json(
			await eventos.listarEventos({
				...contexto.req.query(),
				categoria: contexto.req.queries("categoria"),
			}),
		);
	},
);

app.get(
	"/status",
	describeRoute({
		tags: ["eventos"],
		summary: "Consultar el resumen del organizador",
		description: "Devuelve los contadores de los eventos propios. Acceso: organizador aprobado.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	RequerirOrganizadorAprobado,
	async (contexto) => {
		return contexto.json(await eventos.resumenOrganizador(contexto.get("sesion")));
	},
);

app.get(
	"/organizador/:id_organizador",
	describeRoute({
		tags: ["eventos"],
		summary: "Consultar los eventos de un organizador",
		description:
			"El servicio comprueba el rol y la propiedad de los eventos solicitados. Acceso: organizador aprobado o administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	VerificarSessionRolVerificada(["ORGANIZADOR", "ADMINISTRADOR"]),
	async (contexto) => {
		return contexto.json(
			await eventos.eventosPorOrganizador(
				contexto.req.param("id_organizador"),
				contexto.req.query(),
				contexto.get("sesion"),
			),
		);
	},
);

app.get(
	"/:id",
	describeRoute({
		tags: ["eventos"],
		summary: "Consultar un evento publicado por slug o ID",
		description:
			"El slug se basa en el título. Los identificadores numéricos se conservan por compatibilidad. Acceso: público.",
		security: [],
		responses: {
			200: { description: "Consulta u operación completada." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.json(await eventos.detalleEvento(contexto.req.param("id")));
	},
);

app.post(
	"/",
	describeRoute({
		tags: ["eventos"],
		summary: "Crear un evento del organizador",
		description:
			"Recibe el formulario y sus imágenes. Puede guardarse como borrador o enviarse a revisión. Acceso: organizador aprobado.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(
			eventos_formulario_scheme.safeExtend({ recursos: z.array(z.file()).optional() }),
			"multipart/form-data",
		),
		responses: {
			201: { description: "Recurso creado." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirOrganizadorAprobado,
	bodyLimitado(20, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 8),
	async (contexto) => {
		return contexto.json(
			await eventos.crearEvento(
				await contexto.req.parseBody({ all: true }),
				contexto.get("sesion"),
				contexto.get("recursos"),
			),
			201,
		);
	},
);

app.put(
	"/:id",
	describeRoute({
		tags: ["eventos"],
		summary: "Editar un evento propio",
		description:
			"Un evento publicado vuelve a revisión cuando el organizador lo edita. Acceso: organizador aprobado.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(
			eventos_formulario_scheme.safeExtend({ recursos: z.array(z.file()).optional() }),
			"multipart/form-data",
		),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirOrganizadorAprobado,
	bodyLimitado(20, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 8),
	async (contexto) => {
		return contexto.json(
			await eventos.editarEvento(
				await contexto.req.parseBody({ all: true }),
				contexto.req.param("id"),
				contexto.get("sesion"),
				contexto.get("recursos"),
			),
		);
	},
);

app.delete(
	"/:id",
	describeRoute({
		tags: ["eventos"],
		summary: "Eliminar un evento propio",
		description:
			"Comprueba la propiedad y las reglas de eliminación antes de borrar el contenido. Acceso: organizador aprobado.",
		security: [{ sesion: [] }],
		responses: {
			204: { description: "Operación completada, sin cuerpo de respuesta." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirOrganizadorAprobado,
	async (contexto) => {
		await eventos.eliminarEvento(contexto.req.param("id"), contexto.get("sesion"));
		return contexto.body(null, 204);
	},
);

export { app as EventosRoute };
