import { prisma } from "../../configuracion/db.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";

/** Crea un registro de autenticacion mediante Prisma. */
export function create<T extends Prisma.SolicitudRecuperacionCreateArgs>(
	args: Prisma.SelectSubset<T, Prisma.SolicitudRecuperacionCreateArgs>,
) {
	return prisma.solicitudRecuperacion.create(args);
}

/** Actualiza un registro de autenticacion mediante Prisma. */
export function update<T extends Prisma.SolicitudRecuperacionUpdateArgs>(
	args: Prisma.SelectSubset<T, Prisma.SolicitudRecuperacionUpdateArgs>,
) {
	return prisma.solicitudRecuperacion.update(args);
}

/** Busca un registro por una clave unica de autenticacion mediante Prisma. */
export function findUnique<T extends Prisma.SolicitudRecuperacionFindUniqueArgs>(
	args: Prisma.SelectSubset<T, Prisma.SolicitudRecuperacionFindUniqueArgs>,
) {
	return prisma.solicitudRecuperacion.findUnique(args);
}
