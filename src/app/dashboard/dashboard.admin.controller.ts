import { describeRoute } from "hono-openapi";
import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { obtenerResumenAdmin } from "./dashboard.admin.service.js";

const app = new Hono();
app.get(
	"/",
	describeRoute({
		tags: ["dashboard"],
		summary: "Consultar el resumen administrativo",
		description:
			"Reúne los indicadores del panel sin crear recursos duplicados. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	RequerirAdministrador,
	async (contexto) => {
		return contexto.json(await obtenerResumenAdmin());
	},
);

export { app as DashboardAdminRoute };
