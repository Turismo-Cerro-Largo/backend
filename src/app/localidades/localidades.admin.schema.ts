import { z } from "zod";

export const formularioLocalidad = z.object({
	slug: z
		.string()
		.trim()
		.min(2)
		.max(120)
		.regex(/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/),
	nombre: z.string().trim().min(2).max(120),
	descripcion: z.string().trim().max(500).default(""),
	latitud: z.string().trim().default(""),
	longitud: z.string().trim().default(""),
	estado: z.enum(["PUBLICADO", "OCULTADO"]).default("PUBLICADO"),
	quitar_icono: z.enum(["true", "false"]).default("false"),
});
