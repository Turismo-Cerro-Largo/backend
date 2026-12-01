import { prisma } from "../../configuracion/db.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";

/** Crea el registro si no existe o actualiza el existente de autenticacion mediante Prisma. */
export function upsert<T extends Prisma.VerificacionCorreoUpsertArgs>(
	args: Prisma.SelectSubset<T, Prisma.VerificacionCorreoUpsertArgs>,
) {
	return prisma.verificacionCorreo.upsert(args);
}

/** Busca un registro por una clave unica de autenticacion mediante Prisma. */
export function findUnique<T extends Prisma.VerificacionCorreoFindUniqueArgs>(
	args: Prisma.SelectSubset<T, Prisma.VerificacionCorreoFindUniqueArgs>,
) {
	return prisma.verificacionCorreo.findUnique(args);
}

/** Actualiza los registros que cumplen los filtros de autenticacion mediante Prisma. */
export function updateMany<T extends Prisma.VerificacionCorreoUpdateManyArgs>(
	args: Prisma.SelectSubset<T, Prisma.VerificacionCorreoUpdateManyArgs>,
) {
	return prisma.verificacionCorreo.updateMany(args);
}

/** Elimina los registros que cumplen los filtros de autenticacion mediante Prisma. */
export function deleteMany(args: Prisma.VerificacionCorreoDeleteManyArgs) {
	return prisma.verificacionCorreo.deleteMany(args);
}
