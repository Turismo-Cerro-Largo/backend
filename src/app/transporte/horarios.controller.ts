import type { Context } from "hono";
import * as servicio from "./transporte.service.js";

/**
 * Consulta horarios publicados por recorrido y página; devuelve también los orígenes y
 * destinos disponibles.
 */
export const consultarHorarios = async (c: Context) => {
	return c.json(await servicio.consultarHorarios(c.req.query()));
};
