import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { correoSchema, resetSchema } from "./recuperacion.schema.js";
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
	describeRoute({
		tags: ["auth"],
		summary: "Solicitar un correo de recuperación",
		description:
			"Valida Turnstile y responde de forma genérica para no revelar si el correo está registrado. Acceso: público.",
		security: [],
		requestBody: documentarCuerpo(correoSchema),
		responses: {
			200: { description: "Consulta u operación completada." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
			429: { description: "Se alcanzó el límite de intentos." },
		},
	}),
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
	describeRoute({
		tags: ["auth"],
		summary: "Restablecer la contraseña",
		description:
			"Consume un token válido de un solo uso y cambia la contraseña. Las sesiones anteriores dejan de ser válidas. Acceso: público.",
		security: [],
		requestBody: documentarCuerpo(resetSchema),
		responses: {
			200: { description: "Consulta u operación completada." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
			429: { description: "Se alcanzó el límite de intentos." },
		},
	}),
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
