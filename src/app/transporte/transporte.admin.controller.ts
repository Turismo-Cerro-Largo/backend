import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import * as servicio from "./transporte.service.js";

const app = new Hono();

app.post(
	"/empresas",

	RequerirAdministrador,
	bodyLimitado(12, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.crearEmpresa(
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
			201,
		);
	},
);

app.put(
	"/empresas/:id",

	RequerirAdministrador,
	bodyLimitado(12, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.editarEmpresa(
				contexto.req.param("id"),
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
		);
	},
);

app.delete(
	"/empresas/:id",

	RequerirAdministrador,
	async (contexto) => {
		return contexto.json(await servicio.eliminarEmpresa(contexto.req.param("id")));
	},
);

app.get(
	"/horarios/admin",

	RequerirAdministrador,
	async (contexto) => {
		return contexto.json(await servicio.listarHorariosAdmin());
	},
);

app.post(
	"/horarios",

	RequerirAdministrador,
	bodyLimitado(12, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.crearHorario(
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
			201,
		);
	},
);

app.put(
	"/horarios/:id",

	RequerirAdministrador,
	bodyLimitado(12, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.editarHorario(
				contexto.req.param("id"),
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
		);
	},
);

app.patch(
	"/horarios/:id/estado",

	RequerirAdministrador,
	bodyLimitado(2, "KB"),
	async (contexto) => {
		return contexto.json(
			await servicio.cambiarEstadoHorario(
				contexto.req.param("id"),
				await contexto.req.json().catch(() => {
					return null;
				}),
			),
		);
	},
);

app.delete(
	"/horarios/:id",

	RequerirAdministrador,
	async (contexto) => {
		return contexto.json(await servicio.eliminarHorario(contexto.req.param("id")));
	},
);

export { app as TransporteAdminRoute };
