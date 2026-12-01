import { z } from "zod";

export const datosSchema = z.object({
	email: z.string().trim().toLowerCase().email().max(254),
});

export const confirmarSchema = datosSchema.extend({
	codigo: z.string().regex(/^\d{6}$/),
});
