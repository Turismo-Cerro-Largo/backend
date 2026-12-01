import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { empresaSchema, horarioSchema, estadoHorarioSchema } from "./transporte.schema.js";
import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import * as servicio from "./transporte.service.js";

const app = new Hono();

app.post(
	"/empresas",
	describeRoute({
		tags: ["transporte"],
		summary: "Crear una empresa de transporte",
		description: "Rechaza nombres repetidos. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(empresaSchema),
		responses: {
			201: { description: "Recurso creado." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	bodyLimitado(12, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.crearEmpresa(
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
			201,
		);
	},
);

app.put(
	"/empresas/:id",
	describeRoute({
		tags: ["transporte"],
		summary: "Editar una empresa de transporte",
		description: "Actualiza el nombre y sus datos de contacto. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(empresaSchema),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	bodyLimitado(12, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.editarEmpresa(
				contexto.req.param("id"),
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
		);
	},
);

app.delete(
	"/empresas/:id",
	describeRoute({
		tags: ["transporte"],
		summary: "Eliminar una empresa sin horarios",
		description: "Rechaza la operación mientras tenga horarios asociados. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	async (contexto) => {
		return contexto.json(await servicio.eliminarEmpresa(contexto.req.param("id")));
	},
);

app.get(
	"/horarios/admin",
	describeRoute({
		tags: ["transporte"],
		summary: "Listar todos los horarios para administración",
		description: "Incluye horarios publicados y ocultos. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	RequerirAdministrador,
	async (contexto) => {
		return contexto.json(await servicio.listarHorariosAdmin());
	},
);

app.post(
	"/horarios",
	describeRoute({
		tags: ["transporte"],
		summary: "Crear un horario de ómnibus",
		description: "Comprueba que exista la empresa indicada. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(horarioSchema),
		responses: {
			201: { description: "Recurso creado." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	bodyLimitado(12, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.crearHorario(
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
			201,
		);
	},
);

app.put(
	"/horarios/:id",
	describeRoute({
		tags: ["transporte"],
		summary: "Editar un horario de ómnibus",
		description: "Valida empresa, horas, recorrido, días, precio y estado. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(horarioSchema),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	bodyLimitado(12, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.editarHorario(
				contexto.req.param("id"),
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
		);
	},
);

app.patch(
	"/horarios/:id/estado",
	describeRoute({
		tags: ["transporte"],
		summary: "Publicar u ocultar un horario",
		description: "Actualiza únicamente su estado. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(estadoHorarioSchema),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	bodyLimitado(2, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.cambiarEstadoHorario(
				contexto.req.param("id"),
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
		);
	},
);

app.delete(
	"/horarios/:id",
	describeRoute({
		tags: ["transporte"],
		summary: "Eliminar un horario de ómnibus",
		description: "Elimina el horario indicado de la base. Acceso: administrador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	RequerirAdministrador,
	async (contexto) => {
		return contexto.json(await servicio.eliminarHorario(contexto.req.param("id")));
	},
);

export { app as TransporteAdminRoute };
