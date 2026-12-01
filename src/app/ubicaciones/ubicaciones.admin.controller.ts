import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { ArchivosPublicos } from "../../middleware/Archivos.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import * as servicio from "./ubicaciones.admin.service.js";

const app = new Hono();

app.use("*", RequerirAdministrador);

app.post(
	"/recursos/upload",

	bodyLimitado(82, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp", "gif", "mp4", "webm"], 80, 20),
	async (contexto) => {
		return contexto.json(await servicio.mapearCarga(contexto.get("recursos")), 201);
	},
);

app.get(
	"/",

	async (contexto) => {
		return contexto.json(await servicio.listar(contexto.req.query()));
	},
);

app.get(
	"/:id",

	async (contexto) => {
		return contexto.json(await servicio.detalle(contexto.req.param("id")));
	},
);

app.post(
	"/",

	async (contexto) => {
		const resultado = await servicio.crear(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		return contexto.json(resultado.datos, resultado.status);
	},
);

app.put(
	"/:id",

	async (contexto) => {
		const resultado = await servicio.editar(
			contexto.req.param("id"),
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		return contexto.json(resultado.datos, resultado.status);
	},
);

app.patch(
	"/:id/estado",

	async (contexto) => {
		return contexto.json(
			await servicio.cambiarEstado(
				contexto.req.param("id"),
				await contexto.req.json().catch(() => {
					return null;
				}),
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

export { app as AdminUbicacionesRoute };
