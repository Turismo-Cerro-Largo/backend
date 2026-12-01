import { Hono } from "hono";
import * as servicio from "./ubicaciones.service.js";

const app = new Hono();

app.get(
	"/",

	async (contexto) => {
		const resultado = await servicio.listarPorCategoria(contexto.req.query());
		return contexto.json(resultado.datos, resultado.status);
	},
);

export { app as UbicacionesRoute };
