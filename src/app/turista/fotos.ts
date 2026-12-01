import { leerBytes } from "../../services/storage.service.js";
import path from "node:path";
import { NotFoundError } from "../../configuracion/AppError.js";
import { directorioFotoPerfil } from "../../services/archivos.service.js";

/**
 * Comprueba el formato permitido para una foto antes de usar su nombre en una ruta de
 * archivo.
 */
const nombreValido = (nombre: string) => {
	return /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(nombre);
};

/**
 * Valida el nombre y lee la foto de perfil disponible; rechaza una referencia ausente o
 * invalida.
 */
export async function leerFoto(nombre: string | null) {
	if (!nombre || !nombreValido(nombre)) {
		throw new NotFoundError();
	}
	try {
		const bytes = await leerBytes(
			`privado/perfiles/${nombre}`,
			path.join(directorioFotoPerfil(), nombre),
		);
		if (!bytes) {
			throw new NotFoundError();
		}
		return {
			bytes,
			tipo: nombre.endsWith(".jpg")
				? "image/jpeg"
				: nombre.endsWith(".png")
					? "image/png"
					: "image/webp",
		};
	} catch {
		throw new NotFoundError();
	}
}
