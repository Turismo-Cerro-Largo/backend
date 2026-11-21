import { Hono } from "hono";
import * as categorias from "./categorias.service.js";

const app = new Hono();

app.get("/:id/:archivo{[a-z0-9-]+[.]svg}", async (c) => {
	const { svg, version } = await categorias.obtenerIcono(categorias.validarId(c.req.param("id")));
	const etag = `"${version}"`;
	c.header("Content-Type", "image/svg+xml; charset=utf-8");
	c.header("X-Content-Type-Options", "nosniff");
	c.header("Content-Security-Policy", "default-src 'none'; style-src 'none'; sandbox");
	c.header(
		"Cache-Control",
		c.req.query("v") === version
			? "public, max-age=31536000, immutable"
			: "public, max-age=0, must-revalidate",
	);
	c.header("ETag", etag);
	if (
		c.req
			.header("If-None-Match")
			?.split(",")
			.map((v) => v.trim())
			.includes(etag)
	)
		return c.body(null, 304);
	return c.body(svg);
});

app.get("/", async (c) => c.json(await categorias.listar()));
app.get("/:id", async (c) =>
	c.json(await categorias.buscar(categorias.validarId(c.req.param("id")))),
);

export { app as CategoriasRoute };
