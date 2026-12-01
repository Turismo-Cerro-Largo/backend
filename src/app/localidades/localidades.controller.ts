import { describeRoute } from "hono-openapi";
import { Hono } from "hono";
import { responderIconoLocalidad } from "../shared/localidad-icono.js";
import * as localidades from "./localidades.service.js";

const app = new Hono();

app.get(
	"/",
	describeRoute({
		tags: ["localidades"],
		summary: "Listar las localidades públicas",
		description:
			"Devuelve las localidades disponibles para explorar el departamento. Acceso: público.",
		security: [],
		responses: { 200: { description: "Consulta u operación completada." } },
	}),
	async (contexto) => {
		return contexto.json(await localidades.listar());
	},
);
app.get(
	"/:slug/icono",
	describeRoute({
		tags: ["localidades"],
		summary: "Obtener la imagen de una localidad",
		description: "Busca la localidad por su slug y sirve su imagen disponible. Acceso: público.",
		security: [],
		responses: {
			200: { description: "Consulta u operación completada." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return responderIconoLocalidad(await localidades.obtenerIcono(contexto.req.param("slug")));
	},
);

export { app as LocalidadesRoute };
