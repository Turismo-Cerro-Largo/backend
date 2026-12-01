import type { z } from "zod";
import { ConflictError, NotFoundError } from "../../configuracion/AppError.js";
import { leerFoto } from "./fotos.js";
import { borrarFotoPerfil } from "../../services/archivos.service.js";
import type { perfilSchema, valoracionSchema } from "./turista.schema.js";
import { turistaRepository as repo } from "./turista.repository.js";
import { censurarResena } from "./censurar-resena.js";

type DatosPerfil = z.infer<typeof perfilSchema>;
type DatosValoracion = z.infer<typeof valoracionSchema>;

/** Convierte la referencia interna de la foto en una URL que puede usar el frontend. */
function respuestaPerfil(perfil: Awaited<ReturnType<typeof repo.perfil>>) {
	const { foto_perfil, ...datos } = perfil;
	return {
		...datos,
		foto: foto_perfil ? "/api/turista/foto?v=" + encodeURIComponent(foto_perfil) : null,
	};
}

/** Detiene la operacion si el lugar no esta disponible en el catalogo publico. */
async function exigirLugarPublicado(id: number) {
	if (!(await repo.lugarPublicado(id))) {
		throw new NotFoundError("Este lugar no está disponible.");
	}
}

export const turistaService = {
	/** Consulta los datos del perfil de la cuenta indicada. */
	async perfil(id: number) {
		return respuestaPerfil(await repo.perfil(id));
	},
	/**
	 * Actualiza unicamente los campos de perfil permitidos por el esquema y las reglas del
	 * recurso.
	 */
	async editarPerfil(id: number, datos: DatosPerfil) {
		const resultado = await repo.actualizarPerfil(id, datos);
		if (!resultado.count) {
			throw new ConflictError(
				"La fecha de nacimiento o el género ya están registrados. Recargá el perfil; estos datos solo se pueden completar una vez.",
			);
		}
		return respuestaPerfil(await repo.perfil(id));
	},
	/** Lee la foto de perfil de la cuenta indicada. */
	async foto(id: number) {
		const perfil = await repo.perfil(id);
		return leerFoto(perfil.foto_perfil);
	},
	/**
	 * Guarda la nueva referencia de foto y limpia el archivo anterior cuando el cambio se
	 * confirma.
	 */
	async cambiarFoto(id: number, nombre: string) {
		const previo = await repo.perfil(id);
		const cambio = await repo.cambiarFoto(id, previo.foto_perfil, nombre);
		if (cambio.count !== 1) {
			throw new ConflictError("La foto cambió en otra pestaña. Recargá e intentá nuevamente.");
		}
		await borrarFotoPerfil(previo.foto_perfil);
		return respuestaPerfil({ ...previo, foto_perfil: nombre });
	},
	/** Quita la foto de la cuenta y limpia su archivo anterior. */
	async borrarFoto(id: number) {
		const previo = await repo.perfil(id);
		const cambio = await repo.cambiarFoto(id, previo.foto_perfil, null);
		if (cambio.count !== 1) {
			throw new ConflictError("La foto cambió en otra pestaña. Recargá e intentá nuevamente.");
		}
		await borrarFotoPerfil(previo.foto_perfil);
		return respuestaPerfil(await repo.perfil(id));
	},
	/** Consulta los lugares guardados por la cuenta indicada. */
	async favoritos(id: number) {
		const favoritos = await repo.favoritos(id);
		return {
			favoritos: favoritos.map((favorito) => ({
				id_ubicacion: favorito.id_ubicacion,
				creado_en: favorito.creado_en,
				lugar: favorito.ubicacion.estado === "PUBLICADO" ? favorito.ubicacion : null,
			})),
		};
	},
	/** Asocia un lugar publicado con la cuenta; repetir la operacion no crea duplicados. */
	async guardarFavorito(idUsuario: number, idUbicacion: number) {
		await exigirLugarPublicado(idUbicacion);
		try {
			await repo.guardarFavorito(idUsuario, idUbicacion);
		} catch (error) {
			if ((error as { code?: string }).code !== "P2002") {
				throw error;
			}
		}
		return { guardado: true };
	},
	/** Quita la asociacion entre una cuenta y un lugar favorito. */
	async borrarFavorito(idUsuario: number, idUbicacion: number) {
		await repo.borrarFavorito(idUsuario, idUbicacion);
		return { guardado: false };
	},
	/** Consulta las valoraciones escritas por la cuenta indicada. */
	async valoraciones(id: number) {
		const valoraciones = await repo.valoraciones(id);
		return {
			valoraciones: valoraciones.map((valoracion) => ({
				...valoracion,
				ubicacion: valoracion.ubicacion.estado === "PUBLICADO" ? valoracion.ubicacion : null,
			})),
		};
	},
	/** Elimina una valoracion propia unicamente cuando su estado permite hacerlo. */
	async borrarValoracion(idUsuario: number, idValoracion: number) {
		const resultado = await repo.borrarValoracionPendiente(idUsuario, idValoracion);
		if (!resultado.count) {
			throw new ConflictError(
				"Solo podés eliminar tus valoraciones pendientes. Actualizá la página para ver su estado.",
			);
		}
		return { eliminado: true };
	},
	/** Consulta si la cuenta ya guardo o valoro un lugar publicado. */
	async estadoLugar(idUsuario: number, idUbicacion: number) {
		await exigirLugarPublicado(idUbicacion);
		return repo.estadoLugar(idUsuario, idUbicacion);
	},
	/**
	 * Guarda una valoracion publica y censura las palabras configuradas antes de persistir
	 * el comentario.
	 */
	async crearValoracion(idUsuario: number, idUbicacion: number, datos: DatosValoracion) {
		await exigirLugarPublicado(idUbicacion);
		try {
			return await repo.crearValoracion(idUsuario, idUbicacion, {
				...datos,
				texto: datos.texto === null ? null : censurarResena(datos.texto),
			});
		} catch (error) {
			if ((error as { code?: string }).code === "P2002") {
				throw new ConflictError("Ya enviaste una valoración para este lugar.");
			}
			throw error;
		}
	},
};
