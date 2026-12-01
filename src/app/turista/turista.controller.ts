import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { z } from "zod";
import { Hono } from "hono";
import { BadRequestError } from "../../configuracion/AppError.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { ArchivosFotoPerfil } from "../../middleware/Archivos.js";
import { RequerirTurista } from "../../middleware/Session.js";
import { perfilSchema, valoracionSchema } from "./turista.schema.js";
import { idValido } from "../shared/parametros.js";
import { turistaService } from "./turista.service.js";

const app = new Hono();
app.use("*", RequerirTurista);
app.use("*", bodyLimitado(4, "MB"));

app.get(
	"/perfil",
	describeRoute({
		tags: ["turista"],
		summary: "Consultar el perfil del turista autenticado",
		description: "Devuelve sus datos editables y la URL de su foto. Acceso: turista.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		return contexto.json(await turistaService.perfil(contexto.get("turistaId")));
	},
);
app.put(
	"/perfil",
	describeRoute({
		tags: ["turista"],
		summary: "Editar el perfil del turista",
		description:
			"La fecha de nacimiento y el género solo pueden completarse una vez. Acceso: turista.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(perfilSchema),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		const datos = perfilSchema.safeParse(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		if (!datos.success) {
			throw new BadRequestError(
				"Revisá los datos del perfil. Solo se admiten los campos editables.",
			);
		}
		return contexto.json(await turistaService.editarPerfil(contexto.get("turistaId"), datos.data));
	},
);

app.get(
	"/foto",
	describeRoute({
		tags: ["turista"],
		summary: "Obtener la foto del turista",
		description: "Sirve la foto de la cuenta autenticada. Acceso: turista.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		const { bytes, tipo } = await turistaService.foto(contexto.get("turistaId"));
		contexto.header("Content-Type", tipo);
		contexto.header("X-Content-Type-Options", "nosniff");
		return contexto.body(new Uint8Array(bytes));
	},
);
app.put(
	"/foto",
	describeRoute({
		tags: ["turista"],
		summary: "Cambiar la foto de perfil",
		description:
			"Valida el archivo y elimina la foto anterior después de guardar el cambio. Acceso: turista.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(z.object({ foto: z.file() }), "multipart/form-data"),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	ArchivosFotoPerfil(),
	async (contexto) => {
		return contexto.json(
			await turistaService.cambiarFoto(contexto.get("turistaId"), contexto.get("fotoPerfil")),
		);
	},
);
app.delete(
	"/foto",
	describeRoute({
		tags: ["turista"],
		summary: "Quitar la foto de perfil",
		description: "Elimina la referencia y limpia el archivo anterior. Acceso: turista.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		return contexto.json(await turistaService.borrarFoto(contexto.get("turistaId")));
	},
);

app.get(
	"/favoritos",
	describeRoute({
		tags: ["turista"],
		summary: "Consultar los lugares favoritos",
		description: "Solo muestra los favoritos de la cuenta autenticada. Acceso: turista.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		return contexto.json(await turistaService.favoritos(contexto.get("turistaId")));
	},
);
app.put(
	"/favoritos/:id",
	describeRoute({
		tags: ["turista"],
		summary: "Guardar un lugar como favorito",
		description:
			"El lugar debe estar publicado. Repetir la petición no duplica el favorito. Acceso: turista.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		if (!id) {
			throw new BadRequestError();
		}
		return contexto.json(await turistaService.guardarFavorito(contexto.get("turistaId"), id));
	},
);
app.delete(
	"/favoritos/:id",
	describeRoute({
		tags: ["turista"],
		summary: "Quitar un lugar de favoritos",
		description: "Elimina la asociación de la cuenta autenticada. Acceso: turista.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		if (!id) {
			throw new BadRequestError();
		}
		return contexto.json(await turistaService.borrarFavorito(contexto.get("turistaId"), id));
	},
);

app.get(
	"/valoraciones",
	describeRoute({
		tags: ["turista"],
		summary: "Consultar las valoraciones propias",
		description: "Devuelve las valoraciones enviadas por el turista. Acceso: turista.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		return contexto.json(await turistaService.valoraciones(contexto.get("turistaId")));
	},
);
app.delete(
	"/valoraciones/:id",
	describeRoute({
		tags: ["turista"],
		summary: "Eliminar una valoración propia pendiente",
		description:
			"El servicio comprueba la propiedad y el estado antes de eliminarla. Acceso: turista.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		if (!id) {
			throw new BadRequestError();
		}
		return contexto.json(await turistaService.borrarValoracion(contexto.get("turistaId"), id));
	},
);

app.get(
	"/lugares/:id",
	describeRoute({
		tags: ["turista"],
		summary: "Consultar la relación del turista con un lugar",
		description: "Indica sus favoritos y valoraciones para ese lugar publicado. Acceso: turista.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
		},
	}),
	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		if (!id) {
			throw new BadRequestError();
		}
		return contexto.json(await turistaService.estadoLugar(contexto.get("turistaId"), id));
	},
);
app.post(
	"/lugares/:id/valoracion",
	describeRoute({
		tags: ["turista"],
		summary: "Publicar una valoración de un lugar",
		description:
			"Acepta de una a cinco estrellas. Censura las palabras configuradas antes de guardar el comentario y lo publica por defecto. Acceso: turista.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(valoracionSchema),
		responses: {
			201: { description: "Recurso creado." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		const datos = valoracionSchema.safeParse(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		if (!id || !datos.success) {
			throw new BadRequestError(
				"Elegí de 1 a 5 estrellas y un comentario de hasta 2000 caracteres.",
			);
		}
		return contexto.json(
			{
				valoracion: await turistaService.crearValoracion(contexto.get("turistaId"), id, datos.data),
			},
			201,
		);
	},
);

export { app as TuristaRoute };
