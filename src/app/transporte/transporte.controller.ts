import { describeRoute } from "hono-openapi";
import { consultarHorarios } from "./horarios.controller.js";
import { Hono } from "hono";
import * as servicio from "./transporte.service.js";

const app = new Hono();

app.get(
	"/empresas",
	describeRoute({
		tags: ["transporte"],
		summary: "Listar empresas de transporte",
		description: "Devuelve las empresas ordenadas por nombre. Acceso: público.",
		security: [],
		responses: { 200: { description: "Consulta u operación completada." } },
	}),
	async (contexto) => {
		return contexto.json(await servicio.listarEmpresas());
	},
);

app.get(
	"/empresas/:id",
	describeRoute({
		tags: ["transporte"],
		summary: "Consultar una empresa de transporte",
		description: "Incluye la cantidad de horarios asociados. Acceso: público.",
		security: [],
		responses: {
			200: { description: "Consulta u operación completada." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.json(await servicio.detalleEmpresa(contexto.req.param("id")));
	},
);

app.get(
	"/horarios",
	describeRoute({
		tags: ["transporte"],
		summary: "Consultar los horarios públicos de ómnibus",
		description:
			"Filtra por origen, destino y página. Las horas se presentan como HH:mm, sin fecha. Acceso: público.",
		security: [],
		parameters: [
			{
				name: "origen",
				in: "query",
				description: "Localidad de salida.",
				schema: { type: "string" },
			},
			{
				name: "destino",
				in: "query",
				description: "Localidad de destino.",
				schema: { type: "string" },
			},
			{
				name: "pagina",
				in: "query",
				description: "Página, desde 1; hasta 10000.",
				schema: { type: "string" },
			},
		],
		responses: { 200: { description: "Consulta u operación completada." } },
	}),
	consultarHorarios,
);

app.get(
	"/horarios/:id",
	describeRoute({
		tags: ["transporte"],
		summary: "Consultar un horario publicado",
		description: "Un horario oculto no se devuelve desde esta ruta pública. Acceso: público.",
		security: [],
		responses: {
			200: { description: "Consulta u operación completada." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.json(await servicio.detalleHorario(contexto.req.param("id")));
	},
);

export { app as TransporteRoute };
