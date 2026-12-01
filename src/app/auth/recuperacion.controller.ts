import { Hono } from "hono";
import { bodyLimitado } from "../../middleware/Limit.js";
import { verificarTurnstile } from "../../middleware/Turnstile.js";
import * as servicio from "./recuperacion.service.js";

const app = new Hono();

app.use("*", bodyLimitado(4, "KB"));

app.use("*", async (contexto, siguiente) => {
	contexto.header("Cache-Control", "no-store");
	contexto.header("Referrer-Policy", "no-referrer");
	await siguiente();
});

app.post(
	"/solicitar",

	verificarTurnstile("recuperar-contrasena", "json"),
	async (contexto) => {
		const resultado = await servicio.solicitar(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		return contexto.json(resultado.datos, resultado.status);
	},
);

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

export { app as RecuperacionRoute };
