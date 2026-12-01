import * as eventos from "./eventos.service.js";
import { type Context, Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";

const app = new Hono();
app.use("*", RequerirAdministrador);

app.get(
	"/",

	async (contexto) => {
		return contexto.json(await eventos.listarAdmin(contexto.req.query()));
	},
);
app.get(
	"/calendario",

	async (contexto) => {
		return contexto.json(await eventos.calendarioAdmin(contexto.req.query()));
	},
);
app.get(
	"/:id",

	async (contexto) => {
		return contexto.json(await eventos.detalleAdmin(contexto.req.param("id")));
	},
);

/** Lee la peticion HTTP y delega la moderacion en el servicio de eventos. */
async function cambiarEstadoEvento(contexto: Context) {
	return contexto.json(
		await eventos.cambiarEstado(
			await contexto.req.json().catch(() => {
				return null;
			}),
			contexto.req.param("id") ?? "",
		),
	);
}

app.patch(
	"/:id/estado",

	cambiarEstadoEvento,
);
app.delete(
	"/:id",

	async (contexto) => {
		await eventos.eliminarAdmin(contexto.req.param("id"));
		return contexto.body(null, 204);
	},
);

const legacy = new Hono();
legacy.patch(
	"/:id/estado",

	RequerirAdministrador,
	cambiarEstadoEvento,
);

export { app as AdminEventosRoute, legacy as EventosAdminLegacyRoute };
