import { origenRecuperacion } from "./correo.js";
import { admitirIntento } from "./recuperacion.service.js";
import { type Context, Hono } from "hono";
import { BadRequestError, CuentaBloqueadaError } from "../../configuracion/AppError.js";
import { ArchivosPrivados } from "../../middleware/Archivos.js";
import { Google } from "../../middleware/Google.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { verificarTurnstile } from "../../middleware/Turnstile.js";
import { VERSION_DOCUMENTOS_ORGANIZADOR } from "./auth.schema.js";
import { cerrar_sesion, crear_sesion, leerSesion } from "../../middleware/Session.js";
import * as servicio from "./auth.service.js";

const app = new Hono();

app.post(
	"/login",

	bodyLimitado(32, "KB"),
	async (contexto, siguiente) => {
		if (!admitirIntento("login-global", 500)) {
			return contexto.json({ message: "Demasiados intentos. Esperá unos minutos." }, 429);
		}
		await siguiente();
	},
	verificarTurnstile("login"),
	async (contexto) => {
		const resultado = await servicio.iniciarSesion(await contexto.req.parseBody());
		if (resultado.status === 200) {
			await crear_sesion(contexto, resultado.cuenta);
		}
		return contexto.json(resultado.datos, resultado.status);
	},
);

app.post(
	"/register",

	bodyLimitado(64, "KB"),
	verificarTurnstile("register"),
	async (contexto) => {
		const resultado = await servicio.registrarTurista(await contexto.req.parseBody());
		return contexto.json(resultado.datos, resultado.status);
	},
);

app.post(
	"/register-organizador",

	bodyLimitado(20, "MB"),
	async (contexto, siguiente) => {
		const body = await contexto.req.parseBody();

		if (
			body.aceptaTerminos !== "si" ||
			body.aceptaPrivacidad !== "si" ||
			body.versionDocumentos !== VERSION_DOCUMENTOS_ORGANIZADOR
		) {
			throw new BadRequestError("Debés aceptar los términos y la política de privacidad.");
		}

		await siguiente();
	},
	verificarTurnstile("register-organizador"),
	ArchivosPrivados(),
	async (contexto) => {
		const resultado = await servicio.registrarOrganizador(
			await contexto.req.parseBody(),
			contexto.get("fotoCedulaFrente"),
			contexto.get("fotoCedulaDorso"),
		);
		return contexto.json(resultado.datos, resultado.status);
	},
);

app.get(
	"/google",

	Google(),
	async (contexto) => {
		try {
			await crear_sesion(contexto, await servicio.iniciarConGoogle(contexto.get("user-google")));
		} catch (error) {
			if (error instanceof CuentaBloqueadaError) {
				return contexto.redirect(origenRecuperacion() + "/cuenta-bloqueada");
			}
			throw error;
		}
		return contexto.redirect(origenRecuperacion() + "/");
	},
);

app.get(
	"/check",

	async (contexto) => {
		const sesion = await leerSesion(contexto);
		contexto.header("Cache-Control", "private, no-store");
		return contexto.json(await servicio.consultarSesion(sesion));
	},
);

app.on(
	["POST"],
	"/logout",

	async (contexto: Context) => {
		await cerrar_sesion(contexto);
		return contexto.json({ message: "Exito" }, 200);
	},
);

export { app as AuthRoute };
