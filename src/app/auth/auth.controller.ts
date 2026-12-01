import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { z } from "zod";
import {
	auth_usuario_login_scheem,
	auth_usuario_register_scheem,
	auth_organizador_register_scheem,
} from "./auth.schema.js";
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
	describeRoute({
		tags: ["auth"],
		summary: "Iniciar sesión con correo y contraseña",
		description:
			"Valida Turnstile y las credenciales. Solo una cuenta verificada y habilitada obtiene una cookie de sesión. Acceso: público.",
		security: [],
		requestBody: documentarCuerpo(
			auth_usuario_login_scheem.extend({ turnstileToken: z.string().min(1) }),
			"multipart/form-data",
		),
		responses: {
			200: { description: "Consulta u operación completada." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
			429: { description: "Se alcanzó el límite de intentos." },
		},
	}),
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
	describeRoute({
		tags: ["auth"],
		summary: "Registrar un turista",
		description:
			"Crea la cuenta sin iniciar sesión y envía un código de verificación al correo. Acceso: público.",
		security: [],
		requestBody: documentarCuerpo(
			auth_usuario_register_scheem.extend({ turnstileToken: z.string().min(1) }),
			"multipart/form-data",
		),
		responses: {
			201: { description: "Consulta u operación completada." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
			429: { description: "Se alcanzó el límite de intentos." },
		},
	}),
	bodyLimitado(64, "KB"),
	verificarTurnstile("register"),
	async (contexto) => {
		const resultado = await servicio.registrarTurista(await contexto.req.parseBody());
		return contexto.json(resultado.datos, resultado.status);
	},
);

app.post(
	"/register-organizador",
	describeRoute({
		tags: ["auth"],
		summary: "Registrar un organizador",
		description:
			"Recibe el formulario y ambas fotos de la cédula. El RUT/RUC es opcional. Requiere verificar el correo y posterior aprobación administrativa. Acceso: público.",
		security: [],
		requestBody: documentarCuerpo(
			auth_organizador_register_scheem.extend({
				turnstileToken: z.string().min(1),
				fotoCedulaFrente: z.file(),
				fotoCedulaDorso: z.file(),
			}),
			"multipart/form-data",
		),
		responses: {
			201: { description: "Consulta u operación completada." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
			429: { description: "Se alcanzó el límite de intentos." },
		},
	}),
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
	describeRoute({
		tags: ["auth"],
		summary: "Iniciar sesión con Google",
		description:
			"Inicia OAuth o procesa su callback. Google redirige al sitio al completar la autenticación. Acceso: público.",
		security: [],
		responses: {
			302: { description: "Redirección al destino indicado." },
			429: { description: "Se alcanzó el límite de intentos." },
		},
	}),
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
	describeRoute({
		tags: ["auth"],
		summary: "Consultar la cuenta de la sesión actual",
		description:
			"Comprueba la cookie y devuelve el rol vigente. Una sesión vencida, revocada o bloqueada no permite acceder. Acceso: cuenta autenticada.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			429: { description: "Se alcanzó el límite de intentos." },
		},
	}),
	async (contexto) => {
		const sesion = await leerSesion(contexto);
		contexto.header("Cache-Control", "private, no-store");
		return contexto.json(await servicio.consultarSesion(sesion));
	},
);

app.on(
	["POST"],
	"/logout",
	describeRoute({
		tags: ["auth"],
		summary: "Cerrar sesión",
		description: "Revoca la sesión en la base y elimina la cookie del navegador. Acceso: público.",
		security: [],
		responses: {
			200: { description: "Consulta u operación completada." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
			429: { description: "Se alcanzó el límite de intentos." },
		},
	}),
	async (contexto: Context) => {
		await cerrar_sesion(contexto);
		return contexto.json({ message: "Exito" }, 200);
	},
);

export { app as AuthRoute };
