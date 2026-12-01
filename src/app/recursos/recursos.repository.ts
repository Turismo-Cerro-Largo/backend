import { prisma } from "../../configuracion/db.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";

/** Busca el primer registro que cumple los filtros de recursos multimedia mediante Prisma. */
export function findFirst<T extends Prisma.RecursoFindFirstArgs>(
	args: Prisma.SelectSubset<T, Prisma.RecursoFindFirstArgs>,
) {
	return prisma.recurso.findFirst(args);
}
