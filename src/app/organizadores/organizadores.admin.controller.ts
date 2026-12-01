import { estadoAcceso } from "../shared/acceso-admin.schema.js";
import { cambiarAcceso, eliminar } from "./organizadores.admin.service.js";
import { Hono, type Context } from "hono";
import { BadRequestError } from "../../configuracion/AppError.js";
import { RequerirAdministrador } from "../../middleware/Session.js";
import { bodyLimitado } from "../../middleware/Limit.js";
import { organizador_estado_scheme } from "./organizadores.admin.schema.js";
import { organizadoresAdminService as service } from "./organizadores.admin.service.js";

/** Consulta organizadores con los filtros indicados. */
const listar = (contexto: Context) => {
	return service
		.listar(contexto.req.query("estado"), contexto.req.query("offset"), contexto.req.query("limit"))
		.then((datos) => {
			return contexto.json(datos);
		});
};
/** Busca la ficha de organizadores y rechaza un recurso inexistente. */
const detalle = (contexto: Context) => {
	return service.detalle(contexto.req.param("id") ?? "").then((datos) => {
		return contexto.json(datos);
	});
};
/** Actualiza el estado de organizadores segun las reglas del modulo. */
const cambiarEstado = async (contexto: Context) => {
	const datos = organizador_estado_scheme.safeParse(
		await contexto.req.json().catch(() => {
			return null;
		}),
	);
	if (!datos.success) {
		throw new BadRequestError();
	}
	return contexto.json(await service.cambiarEstado(contexto.req.param("id") ?? "", datos.data));
};

const admin = new Hono();
admin.use("*", RequerirAdministrador);
admin.get(
	"/",

	listar,
);
admin.get(
	"/:id",

	detalle,
);
admin.patch(
	"/:id/estado",

	bodyLimitado(8, "KB"),
	cambiarEstado,
);

// Compatibilidad con el frontend existente: /api/organizador/lista y /:id.
const legacy = new Hono();
legacy.get(
	"/lista",

	RequerirAdministrador,
	listar,
);
legacy.get(
	"/:id",

	RequerirAdministrador,
	detalle,
);
legacy.patch(
	"/:id/estado",

	RequerirAdministrador,
	bodyLimitado(8, "KB"),
	cambiarEstado,
);

admin.patch(
	"/:id/acceso",

	bodyLimitado(2, "KB"),
	async (contexto) => {
		return contexto.json(
			await cambiarAcceso(
				contexto.req.param("id"),
				estadoAcceso(
					await contexto.req.json().catch(() => {
						return null;
					}),
				),
			),
		);
	},
);
admin.delete(
	"/:id",

	async (contexto) => {
		await eliminar(contexto.req.param("id"));
		return contexto.body(null, 204);
	},
);

export { admin as AdminOrganizadoresRoute, legacy as OrganizadorAdminLegacyRoute };
