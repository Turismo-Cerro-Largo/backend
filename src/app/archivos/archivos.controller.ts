import { Hono } from "hono";
import { leerSesion, VerificarSessionRol } from "../../middleware/Session.js";
import * as servicio from "./archivos.service.js";

const app = new Hono();

app.get(
	"/publicos/:archivo",

	async (contexto) => {
		return contexto.redirect(
			await servicio.publico(contexto.req.param("archivo"), () => {
				return leerSesion(contexto);
			}),
			307,
		);
	},
);

app.get(
	"/publicos/seed/:archivo",

	async (contexto) => {
		return contexto.redirect(
			await servicio.seed(contexto.req.param("archivo"), () => {
				return leerSesion(contexto);
			}),
			307,
		);
	},
);

app.get(
	"/privados/:archivo",

	VerificarSessionRol(["ORGANIZADOR", "ADMINISTRADOR"]),
	async (contexto) => {
		const { contenido, tipo } = await servicio.privado(
			contexto.req.param("archivo"),
			contexto.get("sesion"),
		);
		return contexto.body(contenido, 200, {
			"Content-Type": tipo,
			"Cache-Control": "private, no-store",
			"X-Content-Type-Options": "nosniff",
		});
	},
);

export { app as ArchivosRoute };
