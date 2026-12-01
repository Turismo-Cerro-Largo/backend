import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import * as categorias from "./categorias.service.js";

const app = new Hono();

app.post(
	"/preview",

	RequerirAdministrador,
	bodyLimitado(32, "KB"),
	async (contexto) => {
		contexto.header("Cache-Control", "private, no-store");
		return contexto.json(
			categorias.vistaPrevia(
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
		);
	},
);

app.post(
	"/",

	RequerirAdministrador,
	bodyLimitado(32, "KB"),
	async (contexto) => {
		return contexto.json(await categorias.crear(await contexto.req.parseBody()), 201);
	},
);

app.put(
	"/:id",

	RequerirAdministrador,
	bodyLimitado(32, "KB"),
	async (contexto) => {
		const id = categorias.validarId(contexto.req.param("id"));
		return contexto.json(await categorias.editar(id, await contexto.req.parseBody()));
	},
);

app.delete(
	"/:id",

	RequerirAdministrador,
	async (contexto) => {
		await categorias.eliminar(categorias.validarId(contexto.req.param("id")));
		return contexto.body(null, 204);
	},
);

export { app as CategoriasAdminRoute };
