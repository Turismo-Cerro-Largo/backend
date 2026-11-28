import { ForbiddenError } from "../../configuracion/AppError.js";

export function accionAlEditar(estado: string, accion: "borrador" | "revision") {
	if (!["BORRADOR", "RECHAZADO", "PUBLICADO"].includes(estado))
		throw new ForbiddenError("Solo podés editar borradores, eventos rechazados o publicados.");
	return estado === "PUBLICADO" ? "revision" : accion;
}
