import { leerSesion } from "../../middleware/Session.js";
import { Hono } from "hono";
import * as servicio from "./catalogo.service.js";

const app = new Hono();

app.get(
	"/mapa/lugares",

	async (contexto) => {
		return contexto.json(await servicio.lugaresMapa(contexto.req.query()));
	},
);

app.get(
	"/recursos/:id",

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
