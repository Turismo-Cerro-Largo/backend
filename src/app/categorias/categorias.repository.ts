import { prisma } from "../../configuracion/db.js";

const campos = {
	id: true,
	nombre: true,
	descripcion: true,
	icono_version: true,
	color: true,
	_count: { select: { eventos: true, ubicaciones: true } },
} as const;

/** Consulta los registros con los filtros del recurso de categorías mediante Prisma. */
export const listar = () => {
	return prisma.categoria.findMany({ orderBy: { id: "asc" }, select: campos });
};
/** Busca el registro indicado de categorías mediante Prisma. */
export const buscar = (id: number) => {
	return prisma.categoria.findUnique({ where: { id }, select: { ...campos, icono: true } });
};
/** Busca una categoría por nombre para detectar duplicados. */
export const buscarPorNombre = (nombre: string) => {
	return prisma.categoria.findUnique({ where: { nombre }, select: { id: true } });
};
/** Guarda un registro de categorías mediante Prisma. */
export const crear = (data: {
	nombre: string;
	descripcion?: string;
	icono: string;
	color: string;
	icono_version: string;
}) => {
	return prisma.categoria.create({ data });
};
/** Actualiza el registro indicado de categorías mediante Prisma. */
export const editar = (
	id: number,
	data: {
		nombre: string;
		descripcion?: string;
		icono: string;
		color: string;
		icono_version: string;
	},
) => {
	return prisma.categoria.update({ where: { id }, data });
};
/** Elimina un registro de categorías mediante Prisma. */
export const eliminar = (id: number) => {
	return prisma.categoria.delete({ where: { id } });
};
/** Consulta la referencia de la imagen o el icono sin cargar el resto de la ficha. */
export const buscarIcono = (id: number) => {
	return prisma.categoria.findUnique({
		where: { id },
		select: { id: true, nombre: true, icono: true },
	});
};
