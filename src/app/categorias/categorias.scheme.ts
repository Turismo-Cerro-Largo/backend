// src/app/categorias/categorias.scheme.ts

import z from "zod";

export const categoria_scheme = z.object({
	nombre: z.string().trim().min(1).max(28),
	descripcion: z.string().trim().min(1).max(255),
	icono: z.string().trim().min(1).max(20000),
	color: z
		.string()
		.regex(/^#[0-9a-fA-F]{6}$/)
		.transform((valor) => valor.toLowerCase()),
});
