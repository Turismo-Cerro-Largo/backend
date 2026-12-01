import { prisma } from "../../configuracion/db.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";

/**
 * Elimina el registro y sus asociaciones en una transaccion; devuelve las referencias de
 * archivos que deben limpiarse.
 */
export function eliminarDefinitivamente(id: number) {
	return prisma.$transaction(async (tx) => {
		const cuenta = await tx.usuario.findUnique({
			where: { id },
			include: { comentarios: { include: { recursos: { select: { uri: true } } } } },
		});
		if (!cuenta || cuenta.rol !== "TURISTA") {
			return null;
		}
		await tx.verificacionCorreo.deleteMany({ where: { email: cuenta.email, tipo: "TURISTA" } });
		await tx.usuario.delete({ where: { id } });
		return {
			foto: cuenta.foto_perfil,
			recursos: cuenta.comentarios.flatMap((comentario) =>
				comentario.recursos.map((recurso) => recurso.uri),
			),
		};
	});
}

/** Busca un registro por una clave unica de usuarios mediante Prisma. */
export function findUnique<T extends Prisma.UsuarioFindUniqueArgs>(
	args: Prisma.SelectSubset<T, Prisma.UsuarioFindUniqueArgs>,
) {
	return prisma.usuario.findUnique(args);
}

/** Cuenta los registros que cumplen los filtros de usuarios mediante Prisma. */
export function count<T extends Prisma.UsuarioCountArgs>(
	args: Prisma.SelectSubset<T, Prisma.UsuarioCountArgs>,
) {
	return prisma.usuario.count(args);
}

/** Consulta los registros que cumplen los filtros de usuarios mediante Prisma. */
export function findMany<T extends Prisma.UsuarioFindManyArgs>(
	args: Prisma.SelectSubset<T, Prisma.UsuarioFindManyArgs>,
) {
	return prisma.usuario.findMany(args);
}

/** Crea un registro de usuarios mediante Prisma. */
export function create<T extends Prisma.UsuarioCreateArgs>(
	args: Prisma.SelectSubset<T, Prisma.UsuarioCreateArgs>,
) {
	return prisma.usuario.create(args);
}

/** Actualiza un registro de usuarios mediante Prisma. */
export function update<T extends Prisma.UsuarioUpdateArgs>(
	args: Prisma.SelectSubset<T, Prisma.UsuarioUpdateArgs>,
) {
	return prisma.usuario.update(args);
}

/** Aplica las reglas compartidas para bloquear o habilitar la cuenta indicada. */
export function cambiarAcceso(
	id: number,
	estado: import("../../configuracion/generated/prisma/enums.js").EstadoAcceso,
) {
	const where: Prisma.UsuarioWhereInput = {
		id,
		rol: "TURISTA",
		estado_acceso: { notIn: ["ELIMINADO", estado] },
	};
	return prisma.usuario.updateMany({
		where,
		data: { estado_acceso: estado, version_sesion: { increment: 1 } },
	});
}
