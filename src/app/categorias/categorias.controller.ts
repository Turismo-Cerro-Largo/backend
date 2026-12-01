import { Hono } from "hono";
import * as categorias from "./categorias.service.js";

const app = new Hono();

app.get(
	"/:id/:archivo{[a-z0-9-]+[.]svg}",

	async (contexto) => {
		const { svg, version } = await categorias.obtenerIcono(
			categorias.validarId(contexto.req.param("id")),
		);
		const etag = `"${version}"`;
		contexto.header("Content-Type", "image/svg+xml; charset=utf-8");
		contexto.header("X-Content-Type-Options", "nosniff");
		contexto.header("Content-Security-Policy", "default-src 'none'; style-src 'none'; sandbox");
		contexto.header(
			"Cache-Control",
			contexto.req.query("v") === version
				? "public, max-age=31536000, immutable"
				: "public, max-age=0, must-revalidate",
		);
		contexto.header("ETag", etag);
		if (
			contexto.req
				.header("If-None-Match")
				?.split(",")
				.map((v) => {
					return v.trim();
				})
				.includes(etag)
		) {
			return contexto.body(null, 304);
		}
		return contexto.body(svg);
	},
);

app.get(
	"/",

	async (contexto) => {
		return contexto.json(await categorias.listar());
	},
);
app.get(
	"/:id",

	async (contexto) => {
		return contexto.json(await categorias.buscar(categorias.validarId(contexto.req.param("id"))));
	},
);

export { app as CategoriasRoute };
