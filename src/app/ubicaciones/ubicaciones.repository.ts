import { prisma } from "../../configuracion/db.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";

/** Cuenta los registros que cumplen los filtros de ubicaciones mediante Prisma. */
export function count<T extends Prisma.UbicacionCountArgs>(
	args: Prisma.SelectSubset<T, Prisma.UbicacionCountArgs>,
) {
	return prisma.ubicacion.count(args);
}

/** Consulta los registros que cumplen los filtros de ubicaciones mediante Prisma. */
export function findMany<T extends Prisma.UbicacionFindManyArgs>(
	args: Prisma.SelectSubset<T, Prisma.UbicacionFindManyArgs>,
) {
	return prisma.ubicacion.findMany(args);
}

/** Busca un registro por una clave unica de ubicaciones mediante Prisma. */
export function findUnique<T extends Prisma.UbicacionFindUniqueArgs>(
	args: Prisma.SelectSubset<T, Prisma.UbicacionFindUniqueArgs>,
) {
	return prisma.ubicacion.findUnique(args);
}

/** Crea un registro de ubicaciones mediante Prisma. */
export function create<T extends Prisma.UbicacionCreateArgs>(
	args: Prisma.SelectSubset<T, Prisma.UbicacionCreateArgs>,
) {
	return prisma.ubicacion.create(args);
}

/** Actualiza un registro de ubicaciones mediante Prisma. */
export function update<T extends Prisma.UbicacionUpdateArgs>(
	args: Prisma.SelectSubset<T, Prisma.UbicacionUpdateArgs>,
) {
	return prisma.ubicacion.update(args);
}

/** Busca el primer registro que cumple los filtros de ubicaciones mediante Prisma. */
export function findFirst<T extends Prisma.UbicacionFindFirstArgs>(
	args: Prisma.SelectSubset<T, Prisma.UbicacionFindFirstArgs>,
) {
	return prisma.ubicacion.findFirst(args);
}
