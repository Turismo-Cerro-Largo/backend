import { ForbiddenError } from "../../configuracion/AppError.js";

/** Decide la acción de guardado; un evento publicado siempre vuelve a revisión al editarse. */
export function accionAlEditar(estado: string, accion: "borrador" | "revision") {
	if (!["BORRADOR", "RECHAZADO", "PUBLICADO"].includes(estado)) {
		throw new ForbiddenError("Solo podés editar borradores, eventos rechazados o publicados.");
	}
	return estado === "PUBLICADO" ? "revision" : accion;
}

/** Traduce los campos inválidos de Zod a un mensaje legible para el organizador. */
export function mensajeFormulario(issues: readonly { path: PropertyKey[] }[]) {
	const campos: Record<string, string> = {
		titulo: "nombre del evento",
		descripcion: "descripción",
		inicio: "fecha y hora de inicio",
		fin: "fecha y hora de finalización",
		id_categoria: "categoría",
		localidad: "localidad",
		direccion: "dirección",
		latitud: "ubicación en el mapa",
		longitud: "ubicación en el mapa",
		precio: "precio (seleccioná A confirmar si todavía no está definido)",
		precio_a_confirmar: "tipo de entrada",
		es_gratuito: "tipo de entrada",
		telefono: "teléfono",
		correo: "correo electrónico",
		redes: "redes sociales",
		redes_sociales: "enlaces de redes sociales (revisá el tipo y la URL)",
		accion: "acción de guardado",
	};
	const nombres = [
		...new Set(issues.map((issue) => campos[String(issue.path[0])] || "datos del evento")),
	];
	return "Revisá: " + nombres.join(", ") + ".";
}
