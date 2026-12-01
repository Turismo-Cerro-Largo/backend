import nodemailer from "nodemailer";
import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { connect } from "node:tls";
import type SMTPTransport from "nodemailer/lib/smtp-transport/index.js";
import { correoRecuperacion, correoVerificacion } from "./plantillas-correo.js";

/**
 * Abre la conexion TLS con Gmail y completa el callback una sola vez, incluso si falla o
 * vence el tiempo de espera.
 */
const socketGmail: NonNullable<SMTPTransport.Options["getSocket"]> = (_opciones, callback) => {
	const socket = connect({
		host: "smtp.gmail.com",
		port: 465,
		servername: "smtp.gmail.com",
		rejectUnauthorized: true,
	});
	let terminado = false;
	const timer = setTimeout(
		() => socket.destroy(new Error("Tiempo de conexión SMTP agotado.")),
		10000,
	);
	socket.once("error", (error) => {
		clearTimeout(timer);
		if (!terminado) {
			terminado = true;
			callback(error, {});
		}
	});
	socket.once("secureConnect", () => {
		clearTimeout(timer);
		if (!terminado) {
			terminado = true;
			callback(null, { connection: socket, secured: true });
		}
	});
};

/**
 * Valida la configuracion de Gmail y quita los espacios de la contrasena de aplicacion
 * sin registrarla.
 */
function cuentaGmail() {
	const user = process.env.GMAIL_USER?.trim() || "";
	// Google presenta la contrasena de aplicacion en grupos separados por espacios.
	const pass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s/g, "");
	if (!z.email().safeParse(user).success || !/^[a-zA-Z0-9]{16}$/.test(pass)) {
		return null;
	}
	return { user, pass };
}

/** Indica si estan disponibles los datos necesarios para enviar correo. */
export function correoConfigurado() {
	if (process.env.MAIL_MODE === "local") {
		return (
			process.env.NODE_ENV !== "production" &&
			/^cerrolargo_turista_test_[a-z0-9]+$/.test(process.env.DATABASE_NAME || "")
		);
	}
	return process.env.MAIL_MODE === "gmail" && cuentaGmail() !== null;
}

/**
 * Resuelve el origen autorizado del frontend para construir enlaces de correo y
 * redirecciones.
 */
export function origenRecuperacion() {
	const url = new URL(process.env.APP_PUBLIC_URL || "http://localhost:5173");
	if (
		url.username ||
		url.password ||
		url.pathname !== "/" ||
		url.search ||
		url.hash ||
		!["https:", "http:"].includes(url.protocol)
	) {
		throw new Error("APP_PUBLIC_URL debe ser un origen válido.");
	}
	if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
		throw new Error("APP_PUBLIC_URL requiere HTTPS.");
	}
	return url.origin;
}

/** Entrega el enlace de recuperacion mediante el transporte configurado. */
export async function enviarRecuperacion(email: string, token: string) {
	if (!correoConfigurado()) {
		throw new Error("Correo no configurado.");
	}
	const gmail = cuentaGmail();
	// El fragmento no viaja en Referer, solicitudes GET ni logs HTTP.
	const enlace = `${origenRecuperacion()}/restablecer-contrasena#token=${encodeURIComponent(token)}`;
	const mensaje = {
		from: {
			name: process.env.MAIL_FROM_NAME?.trim() || "Cerro Largo 360",
			address: gmail?.user || "no-reply@example.invalid",
		},
		to: email,
		subject: "Recuperá tu acceso a Cerro Largo 360",
		...correoRecuperacion(enlace),
	};
	if (process.env.MAIL_MODE === "local") {
		const dir = path.resolve(".local-mail");
		await mkdir(dir, { recursive: true });
		await writeFile(path.join(dir, `${randomUUID()}.json`), JSON.stringify(mensaje, null, 2), {
			flag: "wx",
			mode: 0o600,
		});
		return;
	}
	if (!gmail) {
		throw new Error(
			"Configurá GMAIL_USER y una contraseña de aplicación de Google de 16 caracteres.",
		);
	}
	const transport = nodemailer.createTransport({
		getSocket: socketGmail,
		host: "smtp.gmail.com",
		port: 465,
		secure: true,
		auth: gmail,
		connectionTimeout: 10000,
		greetingTimeout: 10000,
		socketTimeout: 15000,
		disableFileAccess: true,
		disableUrlAccess: true,
	});
	try {
		await transport.sendMail(mensaje);
	} finally {
		transport.close();
	}
}
/** Entrega el codigo de verificacion sin crear una sesion ni aprobar una cuenta. */
export async function enviarCodigoRegistro(email: string, codigo: string) {
	if (!correoConfigurado()) {
		throw new Error("El correo no está configurado.");
	}

	const gmail = cuentaGmail();

	const mensaje = {
		from: {
			name: process.env.MAIL_FROM_NAME?.trim() || "Cerro Largo 360",
			address: gmail?.user || "no-reply@example.invalid",
		},
		to: email,
		subject: "Verificá tu cuenta - Cerro Largo 360",
		...correoVerificacion(codigo),
	};

	// Conserva la modalidad local para pruebas.
	if (process.env.MAIL_MODE === "local") {
		const dir = path.resolve(".local-mail");
		await mkdir(dir, { recursive: true });

		await writeFile(path.join(dir, `${randomUUID()}.json`), JSON.stringify(mensaje, null, 2), {
			flag: "wx",
			mode: 0o600,
		});
		return;
	}

	if (!gmail) {
		throw new Error("Falta configurar Gmail.");
	}

	const transporte = nodemailer.createTransport({
		getSocket: socketGmail,
		host: "smtp.gmail.com",
		port: 465,
		secure: true,
		auth: gmail,
		connectionTimeout: 10000,
		greetingTimeout: 10000,
		socketTimeout: 15000,
		disableFileAccess: true,
		disableUrlAccess: true,
	});

	try {
		await transporte.sendMail(mensaje);
	} finally {
		transporte.close();
	}
}
