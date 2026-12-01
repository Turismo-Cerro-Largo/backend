import { prisma } from "../../configuracion/db.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";

/** Busca el primer registro que cumple los filtros de archivos mediante Prisma. */
export function findFirst<T extends Prisma.DocumentoOrganizadorFindFirstArgs>(
	args: Prisma.SelectSubset<T, Prisma.DocumentoOrganizadorFindFirstArgs>,
) {
	return prisma.documentoOrganizador.findFirst(args);
}
