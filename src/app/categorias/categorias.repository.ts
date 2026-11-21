import { prisma } from "../../configuracion/db.js";

const campos = {
	id: true,
	nombre: true,
	descripcion: true,
	icono_version: true,
	color: true,
	_count: { select: { eventos: true, ubicaciones: true } },
} as const;

export const listar = () => prisma.categoria.findMany({ orderBy: { id: "asc" }, select: campos });
export const buscar = (id: number) =>
	prisma.categoria.findUnique({ where: { id }, select: { ...campos, icono: true } });
export const buscarPorNombre = (nombre: string) =>
	prisma.categoria.findUnique({ where: { nombre }, select: { id: true } });
export const crear = (data: {
	nombre: string;
	descripcion?: string;
	icono: string;
	color: string;
	icono_version: string;
}) => prisma.categoria.create({ data });
export const editar = (
	id: number,
	data: {
		nombre: string;
		descripcion?: string;
		icono: string;
		color: string;
		icono_version: string;
	},
) => prisma.categoria.update({ where: { id }, data });
export const eliminar = (id: number) => prisma.categoria.delete({ where: { id } });
export const buscarIcono = (id: number) =>
	prisma.categoria.findUnique({ where: { id }, select: { id: true, nombre: true, icono: true } });
