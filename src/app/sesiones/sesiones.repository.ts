import { prisma } from "../../configuracion/db.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";

export function crear(data: Prisma.SesionUncheckedCreateInput, anterior?: string) {
	return prisma.$transaction(async (tx) => {
		if (anterior)
			await tx.sesion.updateMany({
				where: { id_hash: anterior, revocada_en: null },
				data: { revocada_en: new Date() },
			});
		return tx.sesion.create({ data });
	});
}

export function buscar(id_hash: string) {
	return prisma.sesion.findUnique({ where: { id_hash } });
}

export function registrarVerificacion(id_hash: string, ahora: Date) {
	return prisma.sesion.updateMany({
		where: { id_hash, revocada_en: null, expira_en: { gt: ahora } },
		data: { verificada_en: ahora },
	});
}

export function revocar(id_hash: string, ahora: Date) {
	return prisma.sesion.updateMany({
		where: { id_hash, revocada_en: null },
		data: { revocada_en: ahora },
	});
}
