import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "../../configuracion/env.js";
import { CuentaBloqueadaError, UnauthorizedError } from "../../configuracion/AppError.js";
import * as usuarios from "../usuarios/usuarios.repository.js";
import * as organizadores from "../organizadores/organizadores.repository.js";
import * as repository from "./sesiones.repository.js";

export const DURACION_SESION = 7 * 24 * 60 * 60;
const formatoId = /^[A-Za-z0-9_-]{43}$/;
const hashId = (id: string) => createHash("sha256").update(id).digest("hex");
const firmaCredenciales = (hash: string | null, version: number) =>
	createHmac("sha256", env.COOKIE_SECRET)
		.update((hash || "google-only") + (version ? ":" + version : ""))
		.digest("hex");

async function cuentaActual(tipo: string, id: number) {
	if (tipo === "usuario")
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

export async function crear(cuenta: { tipo: string; id: number }, anterior?: string) {
	const actual = await cuentaActual(cuenta.tipo, cuenta.id);
	if (actual?.estado_acceso === "BLOQUEADO") throw new CuentaBloqueadaError();
	if (!actual || !actual.email_verificado || actual.estado_acceso !== "ACTIVO")
		throw new UnauthorizedError();
	const id = randomBytes(32).toString("base64url");
	const ahora = new Date();
	const expira_en = new Date(ahora.getTime() + DURACION_SESION * 1000);
	await repository.crear(
		{
			id_hash: hashId(id),
			id_usuario: cuenta.tipo === "usuario" ? cuenta.id : null,
			id_organizador: cuenta.tipo === "organizador" ? cuenta.id : null,
			firma_credenciales: firmaCredenciales(actual.passhash, actual.version_sesion),
			creado_en: ahora,
			autenticada_en: ahora,
			verificada_en: ahora,
			expira_en,
		},
		anterior && formatoId.test(anterior) ? hashId(anterior) : undefined,
	);
	return { id, expira_en };
}

export async function leer(id?: string) {
	if (!id || !formatoId.test(id)) throw new UnauthorizedError();
	const sesion = await repository.buscar(hashId(id));
	const ahora = new Date();
	if (!sesion || sesion.revocada_en || sesion.expira_en <= ahora) throw new UnauthorizedError();
	const tipo = sesion.id_usuario !== null ? "usuario" : "organizador";
	const cuentaId = sesion.id_usuario ?? sesion.id_organizador;
	if (cuentaId === null || (sesion.id_usuario !== null && sesion.id_organizador !== null))
		throw new UnauthorizedError();
	const cuenta = await cuentaActual(tipo, cuentaId);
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
	if (verificada.count !== 1) throw new UnauthorizedError();
	return { tipo, id: String(cuentaId), rol: cuenta.rol };
}

export async function revocar(id?: string) {
	if (id && formatoId.test(id)) await repository.revocar(hashId(id), new Date());
}
