import { Hono } from "hono";
import { BadRequestError } from "../../configuracion/AppError.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { ArchivosFotoPerfil } from "../../middleware/Archivos.js";
import { RequerirTurista } from "../../middleware/Session.js";
import { perfilSchema, valoracionSchema } from "./turista.schema.js";
import { idValido } from "../shared/parametros.js";
import { turistaService } from "./turista.service.js";

const app = new Hono();
app.use("*", RequerirTurista);
app.use("*", bodyLimitado(4, "MB"));

app.get(
	"/perfil",

	async (contexto) => {
		return contexto.json(await turistaService.perfil(contexto.get("turistaId")));
	},
);
app.put(
	"/perfil",

	async (contexto) => {
		const datos = perfilSchema.safeParse(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		if (!datos.success) {
			throw new BadRequestError(
				"Revisá los datos del perfil. Solo se admiten los campos editables.",
			);
		}
		return contexto.json(await turistaService.editarPerfil(contexto.get("turistaId"), datos.data));
	},
);

app.get(
	"/foto",

	async (contexto) => {
		const { bytes, tipo } = await turistaService.foto(contexto.get("turistaId"));
		contexto.header("Content-Type", tipo);
		contexto.header("X-Content-Type-Options", "nosniff");
		return contexto.body(new Uint8Array(bytes));
	},
);
app.put(
	"/foto",

	ArchivosFotoPerfil(),
	async (contexto) => {
		return contexto.json(
			await turistaService.cambiarFoto(contexto.get("turistaId"), contexto.get("fotoPerfil")),
		);
	},
);
app.delete(
	"/foto",

	async (contexto) => {
		return contexto.json(await turistaService.borrarFoto(contexto.get("turistaId")));
	},
);

app.get(
	"/favoritos",

	async (contexto) => {
		return contexto.json(await turistaService.favoritos(contexto.get("turistaId")));
	},
);
app.put(
	"/favoritos/:id",

	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		if (!id) {
			throw new BadRequestError();
		}
		return contexto.json(await turistaService.guardarFavorito(contexto.get("turistaId"), id));
	},
);
app.delete(
	"/favoritos/:id",

	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		if (!id) {
			throw new BadRequestError();
		}
		return contexto.json(await turistaService.borrarFavorito(contexto.get("turistaId"), id));
	},
);

app.get(
	"/valoraciones",

	async (contexto) => {
		return contexto.json(await turistaService.valoraciones(contexto.get("turistaId")));
	},
);
app.delete(
	"/valoraciones/:id",

	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		if (!id) {
			throw new BadRequestError();
		}
		return contexto.json(await turistaService.borrarValoracion(contexto.get("turistaId"), id));
	},
);

app.get(
	"/lugares/:id",

	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		if (!id) {
			throw new BadRequestError();
		}
		return contexto.json(await turistaService.estadoLugar(contexto.get("turistaId"), id));
	},
);
app.post(
	"/lugares/:id/valoracion",

	async (contexto) => {
		const id = idValido(contexto.req.param("id"));
		const datos = valoracionSchema.safeParse(
			await contexto.req.json().catch(() => {
				return null;
			}),
		);
		if (!id || !datos.success) {
			throw new BadRequestError(
				"Elegí de 1 a 5 estrellas y un comentario de hasta 2000 caracteres.",
			);
		}
		return contexto.json(
			{
				valoracion: await turistaService.crearValoracion(contexto.get("turistaId"), id, datos.data),
			},
			201,
		);
	},
);

export { app as TuristaRoute };
