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

	organizador,
	async (contexto) => {
		return contexto.json(await organizadorService.perfil(Number(contexto.get("sesion").id)));
	},
);
app.put(
	"/",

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
