import { prisma } from "../../configuracion/db.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";

/**
 * Consulta los registros que cumplen los filtros de comentarios y valoraciones mediante
 * Prisma.
 */
export function findMany<T extends Prisma.ComentarioFindManyArgs>(
	args: Prisma.SelectSubset<T, Prisma.ComentarioFindManyArgs>,
) {
	return prisma.comentario.findMany(args);
}

/** Cuenta los registros que cumplen los filtros de comentarios y valoraciones mediante Prisma. */
export function count<T extends Prisma.ComentarioCountArgs>(
	args: Prisma.SelectSubset<T, Prisma.ComentarioCountArgs>,
) {
	return prisma.comentario.count(args);
}

/** Busca un registro por una clave única de comentarios y valoraciones mediante Prisma. */
export function findUnique<T extends Prisma.ComentarioFindUniqueArgs>(
	args: Prisma.SelectSubset<T, Prisma.ComentarioFindUniqueArgs>,
) {
	return prisma.comentario.findUnique(args);
}

/** Actualiza un registro de comentarios y valoraciones mediante Prisma. */
export function update<T extends Prisma.ComentarioUpdateArgs>(
	args: Prisma.SelectSubset<T, Prisma.ComentarioUpdateArgs>,
) {
	return prisma.comentario.update(args);
}

/** Consulta los valores agregados de los comentarios mediante Prisma. */
export function aggregate<T extends Prisma.ComentarioAggregateArgs>(
	args: Prisma.SelectSubset<T, Prisma.ComentarioAggregateArgs>,
) {
	return prisma.comentario.aggregate(args);
}
