import { describeRoute } from "hono-openapi";
import { Hono } from "hono";
import * as servicio from "./lugares.service.js";

const app = new Hono();

app.get(
	"/",
	describeRoute({
		tags: ["lugares"],
		summary: "Consultar los lugares publicados",
		description: "Aplica los filtros y la paginación del catálogo de destinos. Acceso: público.",
		security: [],
		responses: { 200: { description: "Consulta u operación completada." } },
	}),
	async (contexto) => {
		return contexto.json(await servicio.listar(contexto.req.query()));
	},
);

app.get(
	"/:id",
	describeRoute({
		tags: ["lugares"],
		summary: "Consultar la ficha de un lugar",
		description: "Incluye sus recursos y las valoraciones visibles. Acceso: público.",
		security: [],
		responses: {
			200: { description: "Consulta u operación completada." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.json(await servicio.detalle(contexto.req.param("id")));
	},
);

export { app as LugaresRoute };
