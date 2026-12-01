import { describeRoute } from "hono-openapi";
import { Hono } from "hono";
import * as servicio from "./ubicaciones.service.js";

const app = new Hono();

app.get(
	"/",
	describeRoute({
		tags: ["ubicaciones"],
		summary: "Consultar ubicaciones por categoría",
		description:
			"Devuelve ubicaciones públicas aplicando los filtros del catálogo. Acceso: público.",
		security: [],
		responses: { 200: { description: "Consulta u operación completada." } },
	}),
	async (contexto) => {
		const resultado = await servicio.listarPorCategoria(contexto.req.query());
		return contexto.json(resultado.datos, resultado.status);
	},
);

export { app as UbicacionesRoute };
