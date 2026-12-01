import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { z } from "zod";
import { administradorSchema } from "./usuarios.admin.schema.js";
import { estadoAcceso } from "../shared/acceso-admin.schema.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import * as servicio from "./usuarios.admin.service.js";

const app = new Hono();

app.use("*", RequerirAdministrador);

app.post(
	"/",
	describeRoute({
		tags: ["usuarios"],
		summary: "Crear una cuenta administradora",
		description:
			"Solo otro administrador puede crearla. Devuelve el perfil sin la contraseña ni su hash. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(administradorSchema),
		responses: {
			201: { description: "Recurso creado." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	bodyLimitado(4, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.crearAdministrador(
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
			201,
		);
	},
);

app.get(
	"/",
	describeRoute({
		tags: ["usuarios"],
		summary: "Listar usuarios",
		description:
			"Consulta los usuarios con los filtros y límites del panel. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		return contexto.json(await servicio.listar(contexto.req.query()));
	},
);

app.get(
	"/:id/favoritos",
	describeRoute({
		tags: ["usuarios"],
		summary: "Consultar los favoritos de un usuario",
		description: "Permite revisar los lugares guardados por la cuenta. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.json(await servicio.favoritos(contexto.req.param("id"), contexto.req.query()));
	},
);

app.get(
	"/:id",
	describeRoute({
		tags: ["usuarios"],
		summary: "Consultar el perfil administrativo de un usuario",
		description: "Devuelve los campos seleccionados por el servicio. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		return contexto.json(await servicio.detalle(contexto.req.param("id")));
	},
);

app.patch(
	"/:id/acceso",
	describeRoute({
		tags: ["usuarios"],
		summary: "Bloquear o habilitar un usuario",
		description:
			"Bloquear conserva la cuenta y revoca su acceso. No permite modificar administradores. Acceso: administrador.",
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
			await servicio.cambiarAcceso(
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
app.delete(
	"/:id",
	describeRoute({
		tags: ["usuarios"],
		summary: "Eliminar definitivamente un turista",
		description:
			"Elimina sus datos relacionados. Esta operación es distinta de bloquear. Acceso: administrador.",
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
		await servicio.eliminar(contexto.req.param("id"));
		return contexto.body(null, 204);
	},
);

export { app as AdminUsuariosRoute };
