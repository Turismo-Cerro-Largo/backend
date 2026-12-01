import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { z } from "zod";
import { formularioLocalidad } from "./localidades.admin.schema.js";
import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { ArchivosPublicos } from "../../middleware/Archivos.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { responderIconoLocalidad } from "../shared/localidad-icono.js";
import * as servicio from "./localidades.admin.service.js";

const app = new Hono();

app.use("*", RequerirAdministrador);

app.get(
	"/",
	describeRoute({
		tags: ["localidades"],
		summary: "Listar localidades para administración",
		description:
			"Incluye las localidades que puede gestionar el administrador. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		return contexto.json(await servicio.listar());
	},
);

app.get(
	"/:id/icono",
	describeRoute({
		tags: ["localidades"],
		summary: "Consultar la imagen administrativa de una localidad",
		description: "Sirve la imagen de la localidad indicada. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return responderIconoLocalidad(await servicio.icono(contexto.req.param("id")));
	},
);

app.post(
	"/",
	describeRoute({
		tags: ["localidades"],
		summary: "Crear una localidad",
		description:
			"Recibe el formulario y una imagen opcional. Las coordenadas se completan juntas. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(
			formularioLocalidad.extend({ recursos: z.array(z.file()).optional() }),
			"multipart/form-data",
		),
		responses: {
			201: { description: "Recurso creado." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	bodyLimitado(3, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 2, 1),
	async (contexto) => {
		return contexto.json(
			await servicio.crear(await contexto.req.parseBody({ all: true }), contexto.get("recursos")),
			201,
		);
	},
);

app.put(
	"/:id",
	describeRoute({
		tags: ["localidades"],
		summary: "Editar una localidad",
		description:
			"Permite actualizar sus datos, sustituir la imagen o quitarla. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(
			formularioLocalidad.extend({ recursos: z.array(z.file()).optional() }),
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
	bodyLimitado(3, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 2, 1),
	async (contexto) => {
		return contexto.json(
			await servicio.editar(
				contexto.req.param("id"),
				await contexto.req.parseBody({ all: true }),
				contexto.get("recursos"),
			),
		);
	},
);

app.delete(
	"/:id",
	describeRoute({
		tags: ["localidades"],
		summary: "Eliminar una localidad",
		description:
			"Aplica las comprobaciones del servicio antes de eliminarla. Acceso: administrador.",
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
		await servicio.eliminar(contexto.req.param("id"));
		return contexto.body(null, 204);
	},
);

export { app as AdminLocalidadesRoute };
