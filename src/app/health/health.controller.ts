import { RequerirAdministrador } from "../../middleware/Session.js";
import { Hono } from "hono";
import { comprobarSalud } from "./health.service.js";

const app = new Hono();

app.get(
	"/",

	RequerirAdministrador,
	async (contexto) => {
		const resultado = await comprobarSalud();
		return contexto.json({ api: "ok", ...resultado }, resultado.database === "ok" ? 200 : 503);
	},
);

export { app as HealthRoute };
