import * as eventos from "./eventos.service.js";
import { recursoVisible } from "../catalogo/acceso-recursos.js";
import { Hono } from "hono";
import { NotFoundError } from "../../configuracion/AppError.js";
import { ArchivosPublicos } from "../../middleware/Archivos.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { leerSesion, RequerirOrganizadorAprobado } from "../../middleware/Session.js";

const app = new Hono();

app.get(
	"/eventos/media/:nombre",

	async (contexto) => {
		const nombre = contexto.req.param("nombre");
		if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(nombre)) {
			throw new NotFoundError();
		}
		const recurso = await recursoVisible(
			() => {
				return leerSesion(contexto);
			},
			{
				uri: `/api/organizador/eventos/media/${nombre}`,
			},
		);
		if (!recurso) {
			throw new NotFoundError();
		}
		return contexto.redirect(`/api/recursos/${recurso.id}`, 307);
	},
);

app.get(
	"/eventos/categorias",

	RequerirOrganizadorAprobado,
	async (contexto) => {
		return contexto.json(await eventos.categoriasOrganizador());
	},
);

app.get(
	"/eventos",

	RequerirOrganizadorAprobado,
	async (contexto) => {
		return contexto.json(await eventos.listarPropios(contexto.get("sesion")));
	},
);

app.get(
	"/eventos/:id",

	RequerirOrganizadorAprobado,
	async (contexto) => {
		return contexto.json(
			await eventos.detallePropio(contexto.req.param("id"), contexto.get("sesion")),
		);
	},
);

app.post(
	"/eventos",

	RequerirOrganizadorAprobado,
	bodyLimitado(26, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 5, 5),
	async (contexto) => {
		return contexto.json(
			await eventos.crearPropio(
				await contexto.req.parseBody({ all: true }),
				contexto.get("sesion"),
				contexto.get("recursos"),
			),
			201,
		);
	},
);

app.put(
	"/eventos/:id",

	RequerirOrganizadorAprobado,
	bodyLimitado(26, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 5, 5),
	async (contexto) => {
		return contexto.json(
			await eventos.editarPropio(
				await contexto.req.parseBody({ all: true }),
				contexto.req.param("id"),
				contexto.get("sesion"),
				contexto.get("recursos"),
			),
		);
	},
);

export { app as EventosRoute };
