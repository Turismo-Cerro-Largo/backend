import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { z } from "zod";
import { datosSchema_ubicaciones, estadoUbicacionSchema } from "./ubicaciones.admin.scheme.js";
import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { ArchivosPublicos } from "../../middleware/Archivos.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import * as servicio from "./ubicaciones.admin.service.js";

const app = new Hono();

app.use("*", RequerirAdministrador);

app.post(
	"/recursos/upload",
	describeRoute({
		tags: ["ubicaciones"],
		summary: "Cargar imágenes o videos de una ubicación",
		description:
			"Valida el formato real, el tamaño y la cantidad. Devuelve las URI que se utilizan al guardar la ubicación. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(z.object({ recursos: z.array(z.file()) }), "multipart/form-data"),
		responses: {
			201: { description: "Recurso creado." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	bodyLimitado(82, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp", "gif", "mp4", "webm"], 80, 20),
	async (contexto) => {
		return contexto.json(await servicio.mapearCarga(contexto.get("recursos")), 201);
	},
);

app.get(
	"/",
	describeRoute({
		tags: ["ubicaciones"],
		summary: "Listar ubicaciones para administración",
		description:
			"Permite filtrar por texto, categoría y estado con paginación. Acceso: administrador.",
		security: [{ sesion: [] }],
		parameters: [
			{
				name: "buscar",
				in: "query",
				description: "Nombre o datos del lugar, hasta 100 caracteres.",
				schema: { type: "string" },
			},
			{
				name: "estado",
				in: "query",
				description: "PUBLICADO u OCULTADO.",
				schema: { type: "string" },
			},
			{
				name: "categoria",
				in: "query",
				description: "ID de la categoría.",
				schema: { type: "string" },
			},
			{
				name: "offset",
				in: "query",
				description: "Cantidad de ubicaciones que se omiten.",
				schema: { type: "string" },
			},
			{
				name: "limit",
				in: "query",
				description: "Cantidad de resultados, de 1 a 50.",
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
		return contexto.json(await servicio.listar(contexto.req.query()));
	},
);

app.get(
	"/:id",
	describeRoute({
		tags: ["ubicaciones"],
		summary: "Consultar una ubicación para editarla",
		description: "Incluye coordenadas, contacto y recursos ordenados. Acceso: administrador.",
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

app.post(
	"/",
	describeRoute({
		tags: ["ubicaciones"],
		summary: "Crear una ubicación",
		description:
			"Valida los datos y guarda la ubicación junto con sus recursos. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(datosSchema_ubicaciones),
		responses: {
			201: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		const resultado = await servicio.crear(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		return contexto.json(resultado.datos, resultado.status);
	},
);

app.put(
	"/:id",
	describeRoute({
		tags: ["ubicaciones"],
		summary: "Editar una ubicación",
		description: "Actualiza sus datos y el orden de las imágenes o videos. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(datosSchema_ubicaciones),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		const resultado = await servicio.editar(
			contexto.req.param("id"),
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		return contexto.json(resultado.datos, resultado.status);
	},
);

app.patch(
	"/:id/estado",
	describeRoute({
		tags: ["ubicaciones"],
		summary: "Publicar u ocultar una ubicación",
		description: "Cambia su visibilidad en el catálogo y el mapa. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(estadoUbicacionSchema),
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

app.delete(
	"/:id",
	describeRoute({
		tags: ["ubicaciones"],
		summary: "Eliminar una ubicación",
		description:
			"Elimina sus asociaciones y limpia los archivos que corresponden. Acceso: administrador.",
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

export { app as AdminUbicacionesRoute };
