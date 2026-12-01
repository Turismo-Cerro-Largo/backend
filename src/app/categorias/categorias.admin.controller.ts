import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { z } from "zod";
import { categoria_scheme } from "./categorias.scheme.js";
import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import * as categorias from "./categorias.service.js";

const app = new Hono();

app.post(
	"/preview",
	describeRoute({
		tags: ["categorias"],
		summary: "Previsualizar un marcador SVG",
		description:
			"Sanitiza el SVG antes de devolver la vista previa. No guarda una categoría. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(z.object({ icono: z.string().min(1).max(20000) })),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	bodyLimitado(32, "KB"),
	async (contexto) => {
		contexto.header("Cache-Control", "private, no-store");
		return contexto.json(
			categorias.vistaPrevia(
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
		);
	},
);

app.post(
	"/",
	describeRoute({
		tags: ["categorias"],
		summary: "Crear una categoría con su marcador",
		description:
			"Valida nombre, descripción, SVG y color; rechaza nombres repetidos. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(categoria_scheme),
		responses: {
			201: { description: "Recurso creado." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	bodyLimitado(32, "KB"),
	async (contexto) => {
		return contexto.json(await categorias.crear(await contexto.req.parseBody()), 201);
	},
);

app.put(
	"/:id",
	describeRoute({
		tags: ["categorias"],
		summary: "Editar una categoría y su marcador",
		description:
			"Actualiza los datos y la versión del SVG utilizado por el mapa. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(categoria_scheme),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	bodyLimitado(32, "KB"),
	async (contexto) => {
		const id = categorias.validarId(contexto.req.param("id"));
		return contexto.json(await categorias.editar(id, await contexto.req.parseBody()));
	},
);

app.delete(
	"/:id",
	describeRoute({
		tags: ["categorias"],
		summary: "Eliminar una categoría sin contenido asociado",
		description:
			"Rechaza la eliminación si todavía tiene ubicaciones o eventos. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			204: { description: "Operación completada, sin cuerpo de respuesta." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	async (contexto) => {
		await categorias.eliminar(categorias.validarId(contexto.req.param("id")));
		return contexto.body(null, 204);
	},
);

export { app as CategoriasAdminRoute };
