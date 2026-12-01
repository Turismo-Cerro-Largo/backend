import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { z } from "zod";
import { formulario } from "./eventos.organizador.schema.js";
import * as eventos from "./eventos.service.js";
import { recursoVisible } from "../catalogo/acceso-recursos.js";
import { Hono } from "hono";
import { NotFoundError } from "../../configuracion/AppError.js";
import { ArchivosPublicos } from "../../middleware/Archivos.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { leerSesion, RequerirOrganizadorAprobado } from "../../middleware/Session.js";

const app = new Hono();

app.get(
	"/eventos/media/:nombre",
	describeRoute({
		tags: ["eventos"],
		summary: "Abrir un archivo de evento por su nombre anterior",
		description: "Comprueba la visibilidad y redirige a la URL del recurso. Acceso: público.",
		security: [],
		responses: {
			307: { description: "Redirección al destino indicado." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		const nombre = contexto.req.param("nombre");
		if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(nombre)) {
			throw new NotFoundError();
		}
		const recurso = await recursoVisible(
			() => {
				return leerSesion(contexto);
			},
			{
				uri: `/api/organizador/eventos/media/${nombre}`,
			},
		);
		if (!recurso) {
			throw new NotFoundError();
		}
		return contexto.redirect(`/api/recursos/${recurso.id}`, 307);
	},
);

app.get(
	"/eventos/categorias",
	describeRoute({
		tags: ["eventos"],
		summary: "Consultar las categorías disponibles para eventos",
		description:
			"Ofrece las categorías utilizadas por el formulario del organizador. Acceso: organizador aprobado.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	RequerirOrganizadorAprobado,
	async (contexto) => {
		return contexto.json(await eventos.categoriasOrganizador());
	},
);

app.get(
	"/eventos",
	describeRoute({
		tags: ["eventos"],
		summary: "Listar los eventos propios del organizador",
		description:
			"Incluye los estados de edición y revisión del panel. Acceso: organizador aprobado.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	RequerirOrganizadorAprobado,
	async (contexto) => {
		return contexto.json(await eventos.listarPropios(contexto.get("sesion")));
	},
);

app.get(
	"/eventos/:id",
	describeRoute({
		tags: ["eventos"],
		summary: "Abrir un evento propio para editarlo",
		description:
			"Exige que el evento pertenezca a la cuenta autenticada. Acceso: organizador aprobado.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	RequerirOrganizadorAprobado,
	async (contexto) => {
		return contexto.json(
			await eventos.detallePropio(contexto.req.param("id"), contexto.get("sesion")),
		);
	},
);

app.post(
	"/eventos",
	describeRoute({
		tags: ["eventos"],
		summary: "Guardar un evento desde el panel del organizador",
		description: "Recibe el formulario y hasta cinco imágenes. Acceso: organizador aprobado.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(
			formulario.extend({
				recursos: z.array(z.file()).optional(),
			}),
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
	bodyLimitado(26, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 5, 5),
	async (contexto) => {
		return contexto.json(
			await eventos.crearPropio(
				await contexto.req.parseBody({ all: true }),
				contexto.get("sesion"),
				contexto.get("recursos"),
			),
			201,
		);
	},
);

app.put(
	"/eventos/:id",
	describeRoute({
		tags: ["eventos"],
		summary: "Guardar la edición de un evento propio",
		description:
			"Conserva los recursos existentes, añade las imágenes nuevas y vuelve a revisión si el evento estaba publicado. Acceso: organizador aprobado.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(
			formulario.extend({
				recursos: z.array(z.file()).optional(),
			}),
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
	bodyLimitado(26, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 5, 5),
	async (contexto) => {
		return contexto.json(
			await eventos.editarPropio(
				await contexto.req.parseBody({ all: true }),
				contexto.req.param("id"),
				contexto.get("sesion"),
				contexto.get("recursos"),
			),
		);
	},
);

export { app as EventosRoute };
