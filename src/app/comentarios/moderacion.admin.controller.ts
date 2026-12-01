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

	async (contexto) => {
		return contexto.json(
			await moderacionService.listar(contexto.req.query("estado"), contexto.req.query("pagina")),
		);
	},
);

app.patch(
	"/:id",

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
