import type { Context } from "hono";
import * as servicio from "./transporte.service.js";

/**
 * Consulta horarios publicados por recorrido y pagina; devuelve tambien los origenes y
 * destinos disponibles.
 */
export const consultarHorarios = async (c: Context) => {
	return c.json(await servicio.consultarHorarios(c.req.query()));
};
