import * as eventos from "./eventos.service.js";
import { Hono } from "hono";
import {
	VerificarSessionRolVerificada,
	RequerirOrganizadorAprobado,
} from "../../middleware/Session.js";
import { ArchivosPublicos } from "../../middleware/Archivos.js";
import { bodyLimitado } from "../../middleware/Limit.js";

const app = new Hono();

app.get(
	"/",

	async (contexto) => {
		return contexto.json(
			await eventos.listarEventos({
				...contexto.req.query(),
				categoria: contexto.req.queries("categoria"),
			}),
		);
	},
);

app.get(
	"/status",

	RequerirOrganizadorAprobado,
	async (contexto) => {
		return contexto.json(await eventos.resumenOrganizador(contexto.get("sesion")));
	},
);

app.get(
	"/organizador/:id_organizador",

	VerificarSessionRolVerificada(["ORGANIZADOR", "ADMINISTRADOR"]),
	async (contexto) => {
		return contexto.json(
			await eventos.eventosPorOrganizador(
				contexto.req.param("id_organizador"),
				contexto.req.query(),
				contexto.get("sesion"),
			),
		);
	},
);

app.get(
	"/:id",

	async (contexto) => {
		return contexto.json(await eventos.detalleEvento(contexto.req.param("id")));
	},
);

app.post(
	"/",

	RequerirOrganizadorAprobado,
	bodyLimitado(20, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 8),
	async (contexto) => {
		return contexto.json(
			await eventos.crearEvento(
				await contexto.req.parseBody({ all: true }),
				contexto.get("sesion"),
				contexto.get("recursos"),
			),
			201,
		);
	},
);

app.put(
	"/:id",

	RequerirOrganizadorAprobado,
	bodyLimitado(20, "MB"),
	ArchivosPublicos(["jpg", "jpeg", "png", "webp"], 8),
	async (contexto) => {
		return contexto.json(
			await eventos.editarEvento(
				await contexto.req.parseBody({ all: true }),
				contexto.req.param("id"),
				contexto.get("sesion"),
				contexto.get("recursos"),
			),
		);
	},
);

app.delete(
	"/:id",

	RequerirOrganizadorAprobado,
	async (contexto) => {
		await eventos.eliminarEvento(contexto.req.param("id"), contexto.get("sesion"));
		return contexto.body(null, 204);
	},
);

export { app as EventosRoute };
