import { prisma } from "../../configuracion/db.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";

/** Consulta los registros que cumplen los filtros de favoritos mediante Prisma. */
export function findMany<T extends Prisma.FavoritoFindManyArgs>(
	args: Prisma.SelectSubset<T, Prisma.FavoritoFindManyArgs>,
) {
	return prisma.favorito.findMany(args);
}

/** Cuenta los registros que cumplen los filtros de favoritos mediante Prisma. */
export function count<T extends Prisma.FavoritoCountArgs>(
	args: Prisma.SelectSubset<T, Prisma.FavoritoCountArgs>,
) {
	return prisma.favorito.count(args);
}
