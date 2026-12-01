import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { z } from "zod";
import { estadoAcceso } from "../shared/acceso-admin.schema.js";
import { cambiarAcceso, eliminar } from "./organizadores.admin.service.js";
import { Hono, type Context } from "hono";
import { BadRequestError } from "../../configuracion/AppError.js";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { organizador_estado_scheme } from "./organizadores.admin.schema.js";
import { organizadoresAdminService as service } from "./organizadores.admin.service.js";

/** Consulta organizadores con los filtros indicados. */
const listar = (contexto: Context) => {
	return service
		.listar(contexto.req.query("estado"), contexto.req.query("offset"), contexto.req.query("limit"))
		.then((datos) => {
			return contexto.json(datos);
		});
};
/** Busca la ficha de organizadores y rechaza un recurso inexistente. */
const detalle = (contexto: Context) => {
	return service.detalle(contexto.req.param("id") ?? "").then((datos) => {
		return contexto.json(datos);
	});
};
/** Actualiza el estado de organizadores segun las reglas del modulo. */
const cambiarEstado = async (contexto: Context) => {
	const datos = organizador_estado_scheme.safeParse(
		await contexto.req.json().catch(() => {
			return null;
		}),
	);
	if (!datos.success) {
		throw new BadRequestError();
	}
	return contexto.json(await service.cambiarEstado(contexto.req.param("id") ?? "", datos.data));
};

const admin = new Hono();
admin.use("*", RequerirAdministrador);
admin.get(
	"/",
	describeRoute({
		tags: ["organizadores"],
		summary: "Listar organizadores para administración",
		description: "Filtra por estado de aprobación y pagina los resultados. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	listar,
);
admin.get(
	"/:id",
	describeRoute({
		tags: ["organizadores"],
		summary: "Consultar la ficha de un organizador",
		description:
			"Incluye la información necesaria para la revisión administrativa. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	detalle,
);
admin.patch(
	"/:id/estado",
	describeRoute({
		tags: ["organizadores"],
		summary: "Aprobar o rechazar un organizador",
		description: "Solo permite aprobar una cuenta con correo verificado. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(organizador_estado_scheme),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	bodyLimitado(8, "KB"),
	cambiarEstado,
);

// Compatibilidad con el frontend existente: /api/organizador/lista y /:id.
const legacy = new Hono();
legacy.get(
	"/lista",
	describeRoute({
		tags: ["organizadores"],
		summary: "Listar organizadores mediante la ruta anterior",
		description: "Alias conservado para los consumidores existentes. Acceso: administrador.",
		security: [{ sesion: [] }],
		deprecated: true,
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	RequerirAdministrador,
	listar,
);
legacy.get(
	"/:id",
	describeRoute({
		tags: ["organizadores"],
		summary: "Consultar la ficha de un organizador",
		description:
			"Incluye la información necesaria para la revisión administrativa. Acceso: administrador.",
		security: [{ sesion: [] }],
		deprecated: true,
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	RequerirAdministrador,
	detalle,
);
legacy.patch(
	"/:id/estado",
	describeRoute({
		tags: ["organizadores"],
		summary: "Aprobar o rechazar un organizador",
		description: "Solo permite aprobar una cuenta con correo verificado. Acceso: administrador.",
		security: [{ sesion: [] }],
		deprecated: true,
		requestBody: documentarCuerpo(organizador_estado_scheme),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	bodyLimitado(8, "KB"),
	cambiarEstado,
);

admin.patch(
	"/:id/acceso",
	describeRoute({
		tags: ["organizadores"],
		summary: "Bloquear o habilitar un organizador",
		description: "Cambia el acceso sin eliminar la cuenta. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(
			z.object({ estado_acceso: z.enum(["ACTIVO", "BLOQUEADO"]) }).strict(),
		),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	bodyLimitado(2, "KB"),
	async (contexto) => {
		return contexto.json(
			await cambiarAcceso(
				contexto.req.param("id"),
				estadoAcceso(
					await contexto.req.json().catch(() => {
						return null;
					}),
				),
			),
		);
	},
);
admin.delete(
	"/:id",
	describeRoute({
		tags: ["organizadores"],
		summary: "Eliminar definitivamente un organizador",
		description:
			"Elimina la cuenta y limpia sus documentos y recursos relacionados. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			204: { description: "Operación completada, sin cuerpo de respuesta." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		await eliminar(contexto.req.param("id"));
		return contexto.body(null, 204);
	},
);

export { admin as AdminOrganizadoresRoute, legacy as OrganizadorAdminLegacyRoute };
