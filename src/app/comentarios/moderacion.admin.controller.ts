import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { Hono } from "hono";
import { moderacionEstadoSchema } from "./moderacion.admin.schema.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { BadRequestError } from "../../configuracion/AppError.js";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { moderacionService } from "./moderacion.admin.service.js";

const app = new Hono();
app.use("*", RequerirAdministrador);
app.use("*", bodyLimitado(8, "KB"));

app.get(
	"/",
	describeRoute({
		tags: ["comentarios"],
		summary: "Listar valoraciones para moderación",
		description: "Filtra por estado y página. Acceso: administrador.",
		security: [{ sesion: [] }],
		parameters: [
			{
				name: "estado",
				in: "query",
				description: "PENDIENTE_REVISION, PUBLICADO u OCULTADO.",
				schema: { type: "string" },
			},
			{
				name: "pagina",
				in: "query",
				description: "Página, desde 1; se devuelven hasta 30 valoraciones.",
				schema: { type: "string" },
			},
		],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	async (contexto) => {
		return contexto.json(
			await moderacionService.listar(contexto.req.query("estado"), contexto.req.query("pagina")),
		);
	},
);

app.patch(
	"/:id",
	describeRoute({
		tags: ["comentarios"],
		summary: "Publicar u ocultar una valoración",
		description: "Actualiza únicamente el estado de la valoración indicada. Acceso: administrador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(moderacionEstadoSchema),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			404: { description: "El recurso no existe o no está disponible para esta cuenta." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	async (contexto) => {
		const datos = moderacionEstadoSchema.safeParse(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		if (!datos.success) {
			throw new BadRequestError();
		}
		return contexto.json(
			await moderacionService.cambiarEstado(contexto.req.param("id"), datos.data.estado),
		);
	},
);

export { app as ModeracionValoracionesRoute };
