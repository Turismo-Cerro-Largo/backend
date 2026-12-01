import { resolver } from "hono-openapi";
import type { z } from "zod";

/** Describe el cuerpo recibido usando el mismo esquema Zod que valida el servicio. */
export function documentarCuerpo(
	esquema: z.ZodType,
	formato: "application/json" | "multipart/form-data" = "application/json",
) {
	return {
		required: true,
		content: {
			[formato]: { schema: resolver(esquema, { io: "input", unrepresentable: "any" }) },
		},
	};
}
