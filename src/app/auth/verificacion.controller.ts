import { Hono } from "hono";
import { bodyLimitado } from "../../middleware/Limit.js";
import * as servicio from "./verificacion.service.js";

const app = new Hono();

app.use("*", bodyLimitado(4, "KB"));

app.use("*", async (contexto, siguiente) => {
	contexto.header("Cache-Control", "no-store");
	await siguiente();
});

app.post(
	"/confirmar",

	async (contexto) => {
		const resultado = await servicio.confirmar(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		return contexto.json(resultado.datos, resultado.status);
	},
);

app.post(
	"/reenviar",

	async (contexto) => {
		const resultado = await servicio.reenviar(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		return contexto.json(resultado.datos, resultado.status);
	},
);

export { app as VerificacionRoute };
