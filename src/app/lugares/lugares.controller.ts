import { Hono } from "hono";
import * as servicio from "./lugares.service.js";

const app = new Hono();

app.get(
	"/",

	async (contexto) => {
		return contexto.json(await servicio.listar(contexto.req.query()));
	},
);

app.get(
	"/:id",

	async (contexto) => {
		return contexto.json(await servicio.detalle(contexto.req.param("id")));
	},
);

export { app as LugaresRoute };
