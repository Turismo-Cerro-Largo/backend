import { palabrasOfensivas } from "./palabras-ofensivas.js";

/**
 * Normaliza el texto para detectar las palabras configuradas sin depender de mayúsculas
 * o acentos.
 */
function normalizar(palabra: string) {
	return palabra.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const bloqueadas = new Set(palabrasOfensivas.map(normalizar));

/**
 * Reemplaza cada letra de las palabras configuradas por un asterisco antes de guardar la
 * reseña.
 */
export function censurarResena(texto: string) {
	return texto.replace(/[\p{L}\p{M}\p{N}_]+/gu, (palabra) =>
		bloqueadas.has(normalizar(palabra))
			? "*".repeat((palabra.match(/\p{L}/gu) ?? []).length)
			: palabra,
	);
}
