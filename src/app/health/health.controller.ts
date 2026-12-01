import { describeRoute } from "hono-openapi";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { Hono } from "hono";
import { comprobarSalud } from "./health.service.js";

const app = new Hono();

app.get(
	"/",
	describeRoute({
		tags: ["health"],
		summary: "Comprobar la API y la base de datos",
		description:
			"Requiere una sesión administradora. Devuelve 503 si la base no responde. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			503: { description: "La base de datos no está disponible." },
		},
	}),
	RequerirAdministrador,
	async (contexto) => {
		const resultado = await comprobarSalud();
		return contexto.json({ api: "ok", ...resultado }, resultado.database === "ok" ? 200 : 503);
	},
);

export { app as HealthRoute };
