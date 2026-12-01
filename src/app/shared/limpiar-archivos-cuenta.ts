import { borrarArchivos, borrarFotoPerfil } from "../../services/archivos.service.js";

/**
 * Extrae solo los nombres de archivos generados por la plataforma para evitar borrar
 * rutas arbitrarias.
 */
const nombres = (uris: string[]) => {
	return uris.flatMap((uri) => {
		const nombre = /(?:^|\/)([a-f0-9-]{36}\.(?:jpg|jpeg|png|webp|gif|mp4|webm))$/i.exec(uri)?.[1];
		return nombre ? [nombre] : [];
	});
};

/** Limpia la foto, los documentos y los recursos asociados después de eliminar una cuenta. */
export async function limpiarArchivosCuenta(datos: {
	foto?: string | null;
	documentos?: string[];
	recursos: string[];
}) {
	await Promise.all([
		borrarFotoPerfil(datos.foto ?? null),
		borrarArchivos("privados", nombres(datos.documentos ?? [])),
		borrarArchivos("publicos", nombres(datos.recursos)),
	]);
}
