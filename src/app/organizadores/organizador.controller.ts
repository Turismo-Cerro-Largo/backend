import { describeRoute } from "hono-openapi";
import { documentarCuerpo } from "../../documentacion/cuerpos.js";
import { Hono } from "hono";
import { BadRequestError } from "../../configuracion/AppError.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { RequerirOrganizador } from "../../middleware/Session.js";
import { datosPerfil } from "./organizador.scheme.js";
import { organizadorService } from "./organizador.service.js";
const app = new Hono();
const organizador = RequerirOrganizador;

app.get(
	"/",
	describeRoute({
		tags: ["organizadores"],
		summary: "Consultar el perfil del organizador autenticado",
		description:
			"Utiliza la cuenta de la sesión, no un ID enviado por el navegador. Acceso: organizador.",
		security: [{ sesion: [] }],
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			403: { description: "La cuenta está bloqueada o no tiene el permiso requerido." },
		},
	}),
	organizador,
	async (contexto) => {
		return contexto.json(await organizadorService.perfil(Number(contexto.get("sesion").id)));
	},
);
app.put(
	"/",
	describeRoute({
		tags: ["organizadores"],
		summary: "Editar el perfil del organizador",
		description:
			"Actualiza los campos permitidos; una cuenta rechazada puede volver a revisión. Acceso: organizador.",
		security: [{ sesion: [] }],
		requestBody: documentarCuerpo(datosPerfil),
		responses: {
			200: { description: "Consulta u operación completada." },
			401: { description: "No hay una sesión válida." },
			400: { description: "Datos inválidos. Revisá el formulario y sus reglas." },
			403: { description: "Origen no autorizado, verificación rechazada o acceso insuficiente." },
		},
	}),
	organizador,
	bodyLimitado(8, "KB"),
	async (contexto) => {
		const datos = datosPerfil.safeParse(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		if (!datos.success) {
			throw new BadRequestError("Revisá los datos ingresados.");
		}
		return contexto.json(
			await organizadorService.editarPerfil(Number(contexto.get("sesion").id), datos.data),
		);
	},
);

export { app as OrganizadorRoute };
