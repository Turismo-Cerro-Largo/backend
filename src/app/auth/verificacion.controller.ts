import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { confirmarSchema, datosSchema } from "./verificacion.schema.js";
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
	describeRoute({
		tags: ["auth"],
		summary: "Verificar el correo de una cuenta",
		description:
			"Comprueba el código de seis dígitos y habilita el correo. No inicia sesión ni aprueba al organizador. Acceso: público.",
		security: [],
		requestBody: documentarCuerpo(confirmarSchema),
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

app.post(
	"/reenviar",
	describeRoute({
		tags: ["auth"],
		summary: "Reenviar el código de verificación",
		description:
			"Genera otro código respetando los límites de reenvío y de intentos. Acceso: público.",
		security: [],
		requestBody: documentarCuerpo(datosSchema),
		responses: {
			200: { description: "Consulta u operación completada." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
			429: { description: "Se alcanzó el límite de intentos." },
		},
	}),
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
