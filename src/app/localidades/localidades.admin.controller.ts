import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { ArchivosPublicos } from "../../middleware/Archivos.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { responderIconoLocalidad } from "../shared/localidad-icono.js";
import * as servicio from "./localidades.admin.service.js";

const app = new Hono();

app.use("*", RequerirAdministrador);

app.get(
	"/",

	async (contexto) => {
		return contexto.json(await servicio.listar());
	},
);

app.get(
	"/:id/icono",

	async (contexto) => {
		return responderIconoLocalidad(await servicio.icono(contexto.req.param("id")));
	},
);

app.post(
	"/",

	bodyLimitado(3, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 2, 1),
	async (contexto) => {
		return contexto.json(
			await servicio.crear(await contexto.req.parseBody({ all: true }), contexto.get("recursos")),
			201,
		);
	},
);

app.put(
	"/:id",

	bodyLimitado(3, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 2, 1),
	async (contexto) => {
		return contexto.json(
			await servicio.editar(
				contexto.req.param("id"),
				await contexto.req.parseBody({ all: true }),
				contexto.get("recursos"),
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

export { app as AdminLocalidadesRoute };
