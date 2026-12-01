import { slugEvento } from "./eventos-slug.js";
import type { Prisma } from "../../configuracion/generated/prisma/client.js";
import { prisma } from "../../configuracion/db.js";
import type { EstadoEvento } from "../../configuracion/generated/prisma/enums.js";

const seleccionEvento = {
	slug: true,
	id: true,
	titulo: true,
	descripcion: true,
	inicio: true,
	fin: true,
	categoria: { select: { id: true, nombre: true, color: true, icono_version: true } },
	lugar_evento: true,
	latitud: true,
	longitud: true,
	es_gratuito: true,
	precio: true,
	contacto: true,
	redes_sociales: true,
	recursos: {
		orderBy: { orden: "asc" as const },
		select: { id: true, tipo: true, descripcion: true },
	},
} as const;

/** Consulta los eventos públicos aplicando los filtros y la paginación recibidos. */
export function listarPublicados({
	categorias,
	desde,
	hasta,
	buscar,
	limit,
	skip,
}: {
	categorias: number[];
	desde?: Date;
	hasta?: Date;
	buscar: string;
	limit: number;
	skip: number;
}) {
	return prisma.evento.findMany({
		where: {
			estado: "PUBLICADO",
			...(categorias.length ? { id_categoria: { in: categorias } } : {}),
			AND: [
				...(hasta ? [{ inicio: { lte: hasta } }] : []),
				...(desde
					? [{ OR: [{ fin: { gte: desde } }, { fin: null, inicio: { gte: desde } }] }]
					: []),
				...(buscar
					? [
							{
								OR: [
									{ titulo: { contains: buscar, mode: "insensitive" as const } },
									{ lugar_evento: { contains: buscar, mode: "insensitive" as const } },
								],
							},
						]
					: []),
			],
		},
		take: limit,
		skip,
		orderBy: [{ inicio: "asc" }, { id: "asc" }],
		select: seleccionEvento,
	});
}

/** Busca un evento por ID o slug siempre que esté publicado. */
export function buscarPublicado(valor: number | string) {
	return prisma.evento.findFirst({
		where: {
			...(typeof valor === "number" ? { id: valor } : { slug: valor }),
			estado: "PUBLICADO",
		},
		select: seleccionEvento,
	});
}
/** Asigna un slug estable al evento cuando todavía no tiene uno. */
export async function asignarSlug<T extends { id: number; titulo: string; slug: string | null }>(
	evento: T,
): Promise<T & { slug: string }> {
	if (evento.slug) {
		return { ...evento, slug: evento.slug };
	}
	const base = slugEvento(evento.titulo);
	for (let intento = 1; intento <= 100; intento++) {
		const slug = intento === 1 ? base : base + "-" + intento;
		try {
			const actualizado = await prisma.evento.updateMany({
				where: { id: evento.id, slug: null },
				data: { slug },
			});
			if (actualizado.count) {
				return { ...evento, slug };
			}
			const vigente = await prisma.evento.findUniqueOrThrow({
				where: { id: evento.id },
				select: { slug: true },
			});
			if (vigente.slug) {
				return { ...evento, slug: vigente.slug };
			}
		} catch (error) {
			if (
				!(typeof error === "object" && error !== null && "code" in error && error.code === "P2002")
			) {
				throw error;
			}
		}
	}
	throw new Error("No se pudo asignar una URL al evento.");
}

/** Consulta los eventos y estados que puede gestionar el administrador. */
export function listarAdministrables(
	estado: EstadoEvento | undefined,
	buscar: string,
	offset: number,
	limit: number,
) {
	const where = {
		...(estado ? { estado } : {}),
		...(buscar
			? {
					OR: [
						{ titulo: { contains: buscar, mode: "insensitive" as const } },
						{ descripcion: { contains: buscar, mode: "insensitive" as const } },
					],
				}
			: {}),
	};

	return Promise.all([
		prisma.evento.count({ where }),
		prisma.evento.findMany({
			where,
			skip: offset,
			take: limit,
			orderBy: { creado_en: "desc" },
			select: {
				id: true,
				titulo: true,
				estado: true,
				inicio: true,
				creado_en: true,
				lugar_evento: true,
				categoria: { select: { nombre: true } },
				organizador: { select: { id: true, nombre_organizacion: true } },
				recursos: {
					select: { uri: true, tipo: true },
					take: 1,
					orderBy: { orden: "asc" },
				},
			},
		}),
		prisma.evento.count({ where: { estado: "PENDIENTE_REVISION" } }),
	]);
}

/** Consulta los eventos del intervalo utilizado por el calendario. */
export function listarCalendario(
	estado: EstadoEvento | undefined,
	buscar: string,
	desde: Date,
	hasta: Date,
) {
	const where = {
		inicio: { gte: desde, lt: hasta },
		...(estado ? { estado } : {}),
		...(buscar
			? {
					OR: [
						{ titulo: { contains: buscar, mode: "insensitive" as const } },
						{ descripcion: { contains: buscar, mode: "insensitive" as const } },
					],
				}
			: {}),
	};

	return prisma.evento.findMany({
		where,
		orderBy: { inicio: "asc" },
		select: {
			id: true,
			titulo: true,
			estado: true,
			inicio: true,
			creado_en: true,
			lugar_evento: true,
			categoria: { select: { nombre: true } },
			organizador: { select: { id: true, nombre_organizacion: true } },
		},
	});
}

/** Busca la ficha de evento que utiliza el panel administrativo. */
export function buscarAdministrable(id: number) {
	return prisma.evento.findUnique({
		where: { id },
		include: {
			categoria: true,
			organizador: {
				select: { id: true, nombre_organizacion: true, rut_ruc: true },
			},
			recursos: {
				select: { uri: true, tipo: true, orden: true },
				orderBy: { orden: "asc" },
			},
		},
	});
}

/** Cuenta los registros que cumplen los filtros recibidos. */
export function contar<T extends Prisma.EventoCountArgs>(
	args: Prisma.SelectSubset<T, Prisma.EventoCountArgs>,
) {
	return prisma.evento.count(args);
}

/** Consulta los registros con los filtros del recurso de eventos mediante Prisma. */
export function listar<T extends Prisma.EventoFindManyArgs>(
	args: Prisma.SelectSubset<T, Prisma.EventoFindManyArgs>,
) {
	return prisma.evento.findMany(args);
}

/** Guarda un registro de eventos mediante Prisma. */
export async function crear<T extends Prisma.EventoCreateArgs>(
	args: Prisma.SelectSubset<T, Prisma.EventoCreateArgs>,
) {
	const base = slugEvento(args.data.titulo);
	for (let intento = 1; intento <= 100; intento++) {
		const slug = intento === 1 ? base : base + "-" + intento;
		try {
			return await prisma.evento.create({ ...args, data: { ...args.data, slug } } as T);
		} catch (error) {
			if (
				!(
					typeof error === "object" &&
					error !== null &&
					"code" in error &&
					error.code === "P2002" &&
					"meta" in error &&
					JSON.stringify(error.meta).includes("slug")
				)
			) {
				throw error;
			}
		}
	}
	throw new Error("No se pudo asignar una URL al evento.");
}

/** Busca el registro indicado de eventos mediante Prisma. */
export function buscar<T extends Prisma.EventoFindFirstArgs>(
	args: Prisma.SelectSubset<T, Prisma.EventoFindFirstArgs>,
) {
	return prisma.evento.findFirst(args);
}

/** Actualiza el registro indicado de eventos mediante Prisma. */
export function editar<T extends Prisma.EventoUpdateArgs>(
	args: Prisma.SelectSubset<T, Prisma.EventoUpdateArgs>,
) {
	return prisma.evento.update(args);
}

/** Elimina únicamente el evento que coincide con el organizador y los filtros recibidos. */
export function eliminarPropio<T extends Prisma.EventoDeleteManyArgs>(
	args: Prisma.SelectSubset<T, Prisma.EventoDeleteManyArgs>,
) {
	return prisma.evento.deleteMany(args);
}

/** Comprueba si existe el registro con el identificador solicitado. */
export function buscarId<T extends Prisma.EventoFindUniqueArgs>(
	args: Prisma.SelectSubset<T, Prisma.EventoFindUniqueArgs>,
) {
	return prisma.evento.findUnique(args);
}

/** Consulta la categoría indicada antes de asociarla al evento. */
export function buscarCategoria<T extends Prisma.CategoriaFindUniqueArgs>(
	args: Prisma.SelectSubset<T, Prisma.CategoriaFindUniqueArgs>,
) {
	return prisma.categoria.findUnique(args);
}

/** Consulta las categorías disponibles para los eventos. */
export function listarCategorias<T extends Prisma.CategoriaFindManyArgs>(
	args: Prisma.SelectSubset<T, Prisma.CategoriaFindManyArgs>,
) {
	return prisma.categoria.findMany(args);
}

/**
 * Elimina el registro y sus asociaciones en una transacción; devuelve las referencias de
 * archivos que deben limpiarse.
 */
export function eliminarDefinitivamente(id: number) {
	return prisma.$transaction(async (tx) => {
		const evento = await tx.evento.findUnique({
			where: { id },
			select: { recursos: { select: { uri: true } } },
		});
		if (!evento) {
			return null;
		}
		await tx.evento.delete({ where: { id } });
		const uris = evento.recursos.map((recurso) => recurso.uri);
		const compartidos = await tx.recurso.findMany({
			where: { uri: { in: uris } },
			select: { uri: true },
		});
		const usados = new Set(compartidos.map((recurso) => recurso.uri));
		return uris.filter((uri) => !usados.has(uri));
	});
}
