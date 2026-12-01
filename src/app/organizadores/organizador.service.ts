import type { z } from "zod";
import { UnauthorizedError } from "../../configuracion/AppError.js";
import type { datosPerfil } from "./organizador.scheme.js";
import { organizadorRepository as repo } from "./organizador.repository.js";

export const organizadorService = {
	/** Consulta los datos del perfil de la cuenta indicada. */
	async perfil(id: number) {
		const organizador = await repo.perfil(id);
		if (!organizador) {
			throw new UnauthorizedError();
		}
		return organizador;
	},
	/**
	 * Actualiza unicamente los campos de perfil permitidos por el esquema y las reglas del
	 * recurso.
	 */
	async editarPerfil(id: number, datos: z.infer<typeof datosPerfil>) {
		const actual = await repo.estado(id);
		if (!actual) {
			throw new UnauthorizedError();
		}
		return repo.actualizarPerfil(
			id,
			{
				nombre_organizacion: datos.nombre_organizacion,
				departamento: datos.departamento,
				telefono: datos.telefono,
				sitio_web: datos.sitio_web || null,
			},
			actual.estado === "RECHAZADO",
		);
	},
};
