import { Hono } from "hono";
import { responderIconoLocalidad } from "../shared/localidad-icono.js";
import * as localidades from "./localidades.service.js";

const app = new Hono();

app.get(
	"/",

	async (contexto) => {
		return contexto.json(await localidades.listar());
	},
);
app.get(
	"/:slug/icono",

	async (contexto) => {
		return responderIconoLocalidad(await localidades.obtenerIcono(contexto.req.param("slug")));
	},
);

export { app as LocalidadesRoute };
