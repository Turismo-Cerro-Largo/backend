import { Hono } from "hono";
import { RequerirAdministrador } from "../../middleware/Session.js";
import * as servicio from "./comentarios.admin.service.js";

const app = new Hono();

app.use("*", RequerirAdministrador);

app.use("*", async (contexto, siguiente) => {
	await servicio.verificarCuenta(contexto.get("sesion"));
	await siguiente();
});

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

export { app as AdminComentariosRoute };
