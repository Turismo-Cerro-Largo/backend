import * as organizadorRepository from "../app/organizadores/organizadores.repository.js";
import * as sesiones from "../app/sesiones/sesiones.service.js";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import type { Context } from "hono";
import { env } from "../configuracion/env.js";
import {
	CuentaBloqueadaError,
	ForbiddenError,
	UnauthorizedError,
} from "../configuracion/AppError.js";

/**
 * Centraliza HttpOnly, SameSite, ruta y Secure para crear y eliminar la cookie con las
 * mismas opciones.
 */
const opcionesCookie = () => {
	return {
		httpOnly: true,
		secure: env.NODE_ENV === "production",
		sameSite: "Lax" as const,
		path: "/",
	};
};
const lecturas = new WeakMap<Context, Promise<Sesion>>();

/** Crea una sesión revocable y coloca únicamente su ID aleatorio en la cookie HttpOnly. */
export async function crear_sesion(c: Context, cuenta: { tipo: string; id: number; rol: string }) {
	const sesion = await sesiones.crear(cuenta, getCookie(c, "session"));
	setCookie(c, "session", sesion.id, {
		...opcionesCookie(),
		maxAge: sesiones.DURACION_SESION,
		expires: sesion.expira_en,
	});
	c.header("Cache-Control", "private, no-store");
}

/**
 * Comparte una sola lectura de sesión por petición; elimina la cookie cuando la sesión
 * dejó de ser válida.
 */
export async function leerSesion(c: Context): Promise<Sesion> {
	c.header("Cache-Control", "private, no-store");
	const anterior = lecturas.get(c);
	if (anterior) {
		return anterior;
	}
	const lectura = sesiones.leer(getCookie(c, "session")).catch((error) => {
		if (error instanceof UnauthorizedError || error instanceof CuentaBloqueadaError) {
			deleteCookie(c, "session", opcionesCookie());
		}
		throw error;
	});
	lecturas.set(c, lectura);
	return lectura;
}

/** Revoca la sesión en la base y elimina la cookie incluso si la revocación produce un error. */
export async function cerrar_sesion(c: Context) {
	try {
		await sesiones.revocar(getCookie(c, "session"));
	} finally {
		deleteCookie(c, "session", opcionesCookie());
		c.header("Cache-Control", "private, no-store");
	}
}

type Rol = "TURISTA" | "ORGANIZADOR" | "ADMINISTRADOR";
type TipoCuenta = "usuario" | "organizador";
type Sesion = { tipo: string; id: string; rol: string };
type Variables = { sesion: Sesion; turistaId: number };

/** Construye el middleware que comprueba rol, tipo de cuenta y aprobación antes de continuar. */
const requerirAcceso = (
	roles?: readonly Rol[],
	opciones: {
		tipo?: TipoCuenta;
		organizadorAprobado?: boolean;
		privado?: boolean;
		turista?: boolean;
	} = {},
) => {
	return createMiddleware<{ Variables: Variables }>(async (c, next) => {
		const sesion = await leerSesion(c);
		if (roles && !roles.some((rol) => rol === sesion.rol)) {
			throw new ForbiddenError();
		}
		if (opciones.tipo && sesion.tipo !== opciones.tipo) {
			throw new ForbiddenError();
		}
		if (
			opciones.organizadorAprobado &&
			sesion.tipo === "organizador" &&
			!(await organizadorRepository.findFirst({
				where: { id: Number(sesion.id), estado: "APROBADO" },
				select: { id: true },
			}))
		) {
			throw new ForbiddenError("El organizador aún no está aprobado.");
		}
		if (opciones.privado) {
			c.header("Cache-Control", "private, no-store");
		}
		c.set("sesion", sesion);
		if (opciones.turista) {
			c.set("turistaId", Number(sesion.id));
		}
		await next();
	});
};

export const VerificarSession = requerirAcceso();
/** Exige una sesión vigente con alguno de los roles indicados. */
export const VerificarSessionRol = (roles: readonly Rol[]) => {
	return requerirAcceso(roles);
};
/** Exige un rol permitido y, cuando corresponde, un organizador aprobado. */
export const VerificarSessionRolVerificada = (roles: readonly Rol[]) => {
	return requerirAcceso(roles, { organizadorAprobado: true });
};
export const RequerirTurista = requerirAcceso(["TURISTA"], {
	tipo: "usuario",
	privado: true,
	turista: true,
});
export const RequerirAdministrador = requerirAcceso(["ADMINISTRADOR"], {
	tipo: "usuario",
	privado: true,
});
export const RequerirOrganizador = requerirAcceso(["ORGANIZADOR"], {
	tipo: "organizador",
	privado: true,
});
export const RequerirOrganizadorAprobado = requerirAcceso(["ORGANIZADOR"], {
	tipo: "organizador",
	organizadorAprobado: true,
	privado: true,
});

declare module "hono" {
	interface ContextVariableMap {
		sesion: Variables["sesion"];
		turistaId: number;
	}
}
