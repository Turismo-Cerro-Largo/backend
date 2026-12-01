import { consultarHorarios } from "./horarios.controller.js";
import { Hono } from "hono";
import * as servicio from "./transporte.service.js";

const app = new Hono();

app.get(
	"/empresas",

	async (contexto) => {
		return contexto.json(await servicio.listarEmpresas());
	},
);

app.get(
	"/empresas/:id",

	async (contexto) => {
		return contexto.json(await servicio.detalleEmpresa(contexto.req.param("id")));
	},
);

app.get(
	"/horarios",

	consultarHorarios,
);

app.get(
	"/horarios/:id",

	async (contexto) => {
		return contexto.json(await servicio.detalleHorario(contexto.req.param("id")));
	},
);

export { app as TransporteRoute };
