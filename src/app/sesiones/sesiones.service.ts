import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "../../configuracion/env.js";
import { CuentaBloqueadaError, UnauthorizedError } from "../../configuracion/AppError.js";
import * as usuarios from "../usuarios/usuarios.repository.js";
import * as organizadores from "../organizadores/organizadores.repository.js";
import * as repository from "./sesiones.repository.js";

export const DURACION_SESION = 7 * 24 * 60 * 60;
const FORMATO_ID_SESION = /^[A-Za-z0-9_-]{43}$/;
/** Calcula el hash del ID de sesión; el ID original nunca se guarda en la base. */
const calcularHashId = (id: string) => {
	return createHash("sha256").update(id).digest("hex");
};
/** Vincula la sesión con la contraseña y su versión para invalidarla cuando cambian. */
const firmaCredenciales = (hash: string | null, version: number) => {
	return createHmac("sha256", env.COOKIE_SECRET)
		.update((hash || "google-only") + (version ? ":" + version : ""))
		.digest("hex");
};

/** Lee el estado vigente de la cuenta sin confiar en los datos guardados por el navegador. */
async function cuentaActual(tipo: string, id: number) {
	if (tipo === "usuario") {
		return usuarios.findUnique({
			where: { id },
			select: {
				id: true,
				rol: true,
				passhash: true,
				email_verificado: true,
				estado_acceso: true,
				version_sesion: true,
			},
		});
	}
	if (tipo === "organizador") {
		const cuenta = await organizadores.findUnique({
			where: { id },
			select: {
				id: true,
				passhash: true,
				email_verificado: true,
				estado_acceso: true,
				version_sesion: true,
			},
		});
		return cuenta ? { ...cuenta, rol: "ORGANIZADOR" } : null;
	}
	return null;
}

/** Genera un ID aleatorio, guarda solo su hash y sustituye la sesión anterior cuando existe. */
export async function crear(cuenta: { tipo: string; id: number }, anterior?: string) {
	const cuentaActualizada = await cuentaActual(cuenta.tipo, cuenta.id);
	if (cuentaActualizada?.estado_acceso === "BLOQUEADO") {
		throw new CuentaBloqueadaError();
	}
	if (
		!cuentaActualizada ||
		!cuentaActualizada.email_verificado ||
		cuentaActualizada.estado_acceso !== "ACTIVO"
	) {
		throw new UnauthorizedError();
	}
	const id = randomBytes(32).toString("base64url");
	const ahora = new Date();
	const expira_en = new Date(ahora.getTime() + DURACION_SESION * 1000);
	await repository.crear(
		{
			id_hash: calcularHashId(id),
			id_usuario: cuenta.tipo === "usuario" ? cuenta.id : null,
			id_organizador: cuenta.tipo === "organizador" ? cuenta.id : null,
			firma_credenciales: firmaCredenciales(
				cuentaActualizada.passhash,
				cuentaActualizada.version_sesion,
			),
			creado_en: ahora,
			autenticada_en: ahora,
			verificada_en: ahora,
			expira_en,
		},
		anterior && FORMATO_ID_SESION.test(anterior) ? calcularHashId(anterior) : undefined,
	);
	return { id, expira_en };
}

/**
 * Comprueba vigencia, revocación, estado de la cuenta y credenciales antes de devolver
 * su identidad.
 */
export async function leer(id?: string) {
	if (!id || !FORMATO_ID_SESION.test(id)) {
		throw new UnauthorizedError();
	}
	const sesion = await repository.buscar(calcularHashId(id));
	const ahora = new Date();
	if (!sesion || sesion.revocada_en || sesion.expira_en <= ahora) {
		throw new UnauthorizedError();
	}
	const tipo = sesion.id_usuario !== null ? "usuario" : "organizador";
	const idCuenta = sesion.id_usuario ?? sesion.id_organizador;
	if (idCuenta === null || (sesion.id_usuario !== null && sesion.id_organizador !== null)) {
		throw new UnauthorizedError();
	}
	const cuenta = await cuentaActual(tipo, idCuenta);
	if (cuenta?.estado_acceso === "BLOQUEADO") {
		await repository.revocar(sesion.id_hash, ahora);
		throw new CuentaBloqueadaError();
	}
	const firma = cuenta ? firmaCredenciales(cuenta.passhash, cuenta.version_sesion) : null;
	if (
		!cuenta ||
		!cuenta.email_verificado ||
		cuenta.estado_acceso !== "ACTIVO" ||
		!firma ||
		!/^[a-f0-9]{64}$/.test(sesion.firma_credenciales) ||
		!timingSafeEqual(Buffer.from(sesion.firma_credenciales), Buffer.from(firma))
	) {
		await repository.revocar(sesion.id_hash, ahora);
		throw new UnauthorizedError();
	}
	const verificada = await repository.registrarVerificacion(sesion.id_hash, new Date());
	if (verificada.count !== 1) {
		throw new UnauthorizedError();
	}
	return { tipo, id: String(idCuenta), rol: cuenta.rol };
}

/** Marca la sesión como revocada. Un ID ausente o inválido no produce una consulta. */
export async function revocar(id?: string) {
	if (id && FORMATO_ID_SESION.test(id)) {
		await repository.revocar(calcularHashId(id), new Date());
	}
}
