import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { obtenerResumenAdmin } from "./dashboard.admin.service.js";

const app = new Hono();
app.get(
	"/",

	RequerirAdministrador,
	async (contexto) => {
		return contexto.json(await obtenerResumenAdmin());
	},
);

export { app as DashboardAdminRoute };
