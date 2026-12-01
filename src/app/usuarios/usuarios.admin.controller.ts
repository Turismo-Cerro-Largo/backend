import { estadoAcceso } from "../shared/acceso-admin.schema.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import * as servicio from "./usuarios.admin.service.js";

const app = new Hono();

app.use("*", RequerirAdministrador);

app.post(
	"/",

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

	async (contexto) => {
		return contexto.json(await servicio.listar(contexto.req.query()));
	},
);

app.get(
	"/:id/favoritos",

	async (contexto) => {
		return contexto.json(await servicio.favoritos(contexto.req.param("id"), contexto.req.query()));
	},
);

app.get(
	"/:id",

	async (contexto) => {
		return contexto.json(await servicio.detalle(contexto.req.param("id")));
	},
);

app.patch(
	"/:id/acceso",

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

	async (contexto) => {
		await servicio.eliminar(contexto.req.param("id"));
		return contexto.body(null, 204);
	},
);

export { app as AdminUsuariosRoute };
