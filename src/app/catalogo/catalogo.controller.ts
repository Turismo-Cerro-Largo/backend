import { describeRoute } from "hono-openapi";
import { leerSesion } from "../../middleware/Session.js";
import { Hono } from "hono";
import * as servicio from "./catalogo.service.js";

const app = new Hono();

app.get(
	"/mapa/lugares",
	describeRoute({
		tags: ["catalogo"],
		summary: "Consultar los marcadores publicados del mapa",
		description:
			"Filtra por texto y devuelve hasta 500 lugares. El campo limitado indica si existen más resultados. Acceso: público.",
		security: [],
		parameters: [
			{
				name: "buscar",
				in: "query",
				description: "Nombre, localidad o categoría; hasta 100 caracteres.",
				schema: { type: "string" },
			},
		],
		responses: { 200: { description: "Consulta u operación completada." } },
	}),
	async (contexto) => {
		return contexto.json(await servicio.lugaresMapa(contexto.req.query()));
	},
);

app.get(
	"/recursos/:id",
	describeRoute({
		tags: ["catalogo"],
		summary: "Obtener una imagen o un video",
		description:
			"Los archivos publicados son públicos. Los de contenido no publicado requieren permiso. Admite rangos de bytes para videos. Acceso: público.",
		security: [],
		responses: {
			200: { description: "Consulta u operación completada." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	(contexto) => {
		return servicio.servirRecurso(
			contexto.req.param("id"),
			contexto.req.header("range"),
			contexto.req.method === "HEAD",
			() => {
				return leerSesion(contexto);
			},
		);
	},
);

export { app as PublicoRoute };
