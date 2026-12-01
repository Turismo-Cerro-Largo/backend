import { eventos_estado_scheme, eventos_formulario_scheme } from "./eventos.scheme.js";
import { formulario, type Datos } from "./eventos.organizador.schema.js";
import { borrar_publicos } from "../../middleware/Archivos.js";
import {
	BadRequestError,
	ConflictError,
	ForbiddenError,
	NotFoundError,
} from "../../configuracion/AppError.js";
import { limpiarArchivosCuenta } from "../shared/limpiar-archivos-cuenta.js";
import { accionAlEditar, mensajeFormulario } from "./eventos-edicion.js";
import { idValido } from "../shared/parametros.js";
import * as eventosRepository from "./eventos.repository.js";
import { categoriaPublica } from "../categorias/categoria-svg.js";
import type { EstadoEvento } from "../../configuracion/generated/prisma/enums.js";
import type { z } from "zod";

/** Prepara los campos que comparten la creación y la edición del formulario público. */
function prepararCamposEvento(datos: z.infer<typeof eventos_formulario_scheme>) {
	const esGratuito = datos.es_gratuito === "true";
	const precioPendiente = datos.precio_a_confirmar === "true";
	const lugar = [datos.localidad, datos.direccion].filter(Boolean).join(", ");
	const contacto = [datos.telefono, datos.correo, datos.redes].filter(Boolean).join(" | ");

	return {
		redes_sociales: datos.redes_sociales,
		titulo: datos.titulo,
		descripcion: datos.descripcion,
		inicio: new Date(datos.inicio),
		fin: datos.fin ? new Date(datos.fin) : null,
		lugar_evento: lugar || null,
		latitud: datos.latitud || null,
		longitud: datos.longitud || null,
		es_gratuito: esGratuito,
		precio: esGratuito || precioPendiente ? null : datos.precio || null,
		contacto: contacto || null,
		id_categoria: datos.id_categoria,
	};
}

/** Interpreta una fecha de filtro como el inicio o el final de ese día en Uruguay. */
export function fechaFiltro(valor: string | undefined, fin = false) {
	if (!valor) {
		return undefined;
	}
	if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
		throw new BadRequestError("Fecha inválida.");
	}
	const dia = new Date(valor + "T00:00:00Z");
	if (!Number.isFinite(dia.getTime()) || dia.toISOString().slice(0, 10) !== valor) {
		throw new BadRequestError("Fecha inválida.");
	}
	// Los filtros corresponden a días completos de Uruguay (UTC-3).
	return new Date(valor + (fin ? "T23:59:59.999-03:00" : "T00:00:00-03:00"));
}
/** Construye las URL públicas de los recursos de un evento sin modificar el objeto recibido. */
function serializarEvento<
	T extends { recursos: { id: number; tipo: string; descripcion: string | null }[] },
>(evento: T) {
	const recursos = evento.recursos.map((recurso) => ({
		...recurso,
		uri: `/api/recursos/${recurso.id}`,
	}));
	return { ...evento, recursos };
}

/**
 * Consulta los eventos publicados con filtros y paginación; prepara sus slugs y recursos
 * públicos.
 */
export async function listarEventos(query: {
	limit?: string;
	categoria?: string[];
	offset?: string;
	desde?: string;
	hasta?: string;
	buscar?: string;
	pagina?: string;
}) {
	const limit = Number(query.limit || 50);
	if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
		throw new BadRequestError();
	}
	const categorias = (query.categoria || []).flatMap((v) => v.split(",")).map(Number);
	const offset = query.offset === undefined ? undefined : Number(query.offset);
	if (
		categorias.some((n) => !Number.isSafeInteger(n) || n < 1) ||
		(offset !== undefined && (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000))
	) {
		throw new BadRequestError();
	}
	const desde = fechaFiltro(query.desde);
	const hasta = fechaFiltro(query.hasta, true);
	const buscar = (query.buscar || "").trim();
	if (buscar.length > 100 || (desde && hasta && desde > hasta)) {
		throw new BadRequestError("Revisá el rango de fechas.");
	}
	const pagina = Number(query.pagina || 1);
	if (!Number.isInteger(pagina) || pagina < 1 || pagina > 10000) {
		throw new BadRequestError();
	}
	const eventos = await eventosRepository.listarPublicados({
		categorias,
		desde,
		hasta,
		buscar,
		limit,
		skip: offset ?? (pagina - 1) * limit,
	});
	return Promise.all(
		eventos.map(async (evento) =>
			serializarEvento({
				...(await eventosRepository.asignarSlug(evento)),
				categoria: categoriaPublica(evento.categoria),
			}),
		),
	);
}

/** Busca un evento publicado por slug o ID. No expone borradores ni eventos ocultos. */
export async function detalleEvento(valor: string) {
	const id = /^\d+$/.test(valor) ? idValido(valor) : null;
	if ((!id && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(valor)) || valor.length > 180) {
		throw new NotFoundError();
	}
	const evento = await eventosRepository.buscarPublicado(id || valor);
	if (!evento) {
		throw new NotFoundError("Evento no disponible.");
	}
	return serializarEvento({
		...(await eventosRepository.asignarSlug(evento)),
		categoria: categoriaPublica(evento.categoria),
	});
}

const estados = [
	"BORRADOR",
	"PENDIENTE_REVISION",
	"PUBLICADO",
	"RECHAZADO",
	"CANCELADO",
	"FINALIZADO",
];

/** Valida el identificador recibido por las operaciones administrativas de eventos. */
const idAdmin = (valor: string) => {
	const n = Number(valor);
	if (!Number.isSafeInteger(n) || n < 1) {
		throw new BadRequestError();
	}
	return n;
};

/** Valida un parámetro numérico de paginación con su valor predeterminado y límite. */
const pagina = (s: string | undefined, defecto: number, maximo: number) => {
	const n = s === undefined ? defecto : Number(s);
	if (!Number.isSafeInteger(n) || n < 0 || n > maximo) {
		throw new BadRequestError();
	}
	return n;
};

/**
 * Aplica los filtros del panel administrativo y consulta el contenido que requiere
 * moderación.
 */
export async function listarAdmin(query: {
	estado?: string;
	buscar?: string;
	offset?: string;
	limit?: string;
}) {
	const estado = query.estado;
	if (estado && !estados.includes(estado)) {
		throw new BadRequestError();
	}

	const buscar = (query.buscar ?? "").trim();
	if (buscar.length > 120) {
		throw new BadRequestError();
	}

	const offset = pagina(query.offset, 0, 1000000);
	const limit = Math.max(1, pagina(query.limit, 12, 50));

	const [total, eventos, pendientes] = await eventosRepository.listarAdministrables(
		estado as EstadoEvento | undefined,
		buscar,
		offset,
		limit,
	);
	return { eventos, total, pendientes, offset, limit };
}

/** Consulta los eventos del mes solicitado para el calendario del administrador. */
export async function calendarioAdmin(query: { mes?: string; estado?: string; buscar?: string }) {
	const mes = (query.mes ?? "").trim();
	const estado = query.estado;
	const buscar = (query.buscar ?? "").trim();

	if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
		throw new BadRequestError();
	}
	if (estado && !estados.includes(estado)) {
		throw new BadRequestError();
	}
	if (buscar.length > 120) {
		throw new BadRequestError();
	}

	const [anio, numeroMes] = mes.split("-").map(Number);

	// Uruguay usa UTC-3. Se interpretan los límites del mes en hora uruguaya.
	// Se asume que los DateTime de Prisma representan instantes UTC.
	const desde = new Date(Date.UTC(anio, numeroMes - 1, 1, 3));
	const hasta = new Date(Date.UTC(anio, numeroMes, 1, 3));

	const eventos = await eventosRepository.listarCalendario(
		estado as EstadoEvento | undefined,
		buscar,
		desde,
		hasta,
	);
	return { mes, total: eventos.length, eventos };
}

/** Obtiene la ficha completa que utiliza el administrador para moderar un evento. */
export async function detalleAdmin(valor: string) {
	const evento = await eventosRepository.buscarAdministrable(idAdmin(valor));
	if (!evento) {
		throw new NotFoundError();
	}

	return {
		...evento,
		organizador: evento.organizador
			? {
					id: evento.organizador.id,
					nombre_organizacion: evento.organizador.nombre_organizacion,
					rut: evento.organizador.rut_ruc,
				}
			: null,
	};
}

/** Reúne los contadores y últimos eventos de la cuenta organizadora. */
export async function resumenOrganizador(sesion: { id: string; rol: string }) {
	const [total, pendientes, publicados, borradores, ultimos] = await Promise.all([
		eventosRepository.contar({ where: { id_organizador: Number(sesion.id) } }),
		eventosRepository.contar({
			where: { id_organizador: Number(sesion.id), estado: "PENDIENTE_REVISION" },
		}),
		eventosRepository.contar({
			where: { id_organizador: Number(sesion.id), estado: "PUBLICADO" },
		}),
		eventosRepository.contar({
			where: { id_organizador: Number(sesion.id), estado: "BORRADOR" },
		}),
		eventosRepository.listar({
			where: { id_organizador: Number(sesion.id) },
			orderBy: { creado_en: "desc" },
			take: 5,
			select: { id: true, titulo: true, inicio: true, estado: true },
		}),
	]);

	return { total, pendientes, publicados, borradores, ultimos };
}

/** Consulta eventos comprobando que la sesión pueda acceder al organizador solicitado. */
export async function eventosPorOrganizador(
	id_organizador: string,
	query: Record<string, string | undefined>,
	sesion: { id: string; rol: string },
) {
	if (!Number.isInteger(Number(id_organizador)) || Number(id_organizador) < 1) {
		throw new BadRequestError();
	}

	if (sesion.rol !== "ADMINISTRADOR" && Number(id_organizador) !== Number(sesion.id)) {
		throw new NotFoundError();
	}

	if (
		query.estado &&
		![
			"BORRADOR",
			"PENDIENTE_REVISION",
			"PUBLICADO",
			"RECHAZADO",
			"CANCELADO",
			"FINALIZADO",
		].includes(query.estado as string)
	) {
		throw new BadRequestError();
	}

	const eventos = await eventosRepository.listar({
		where: {
			id_organizador: Number(id_organizador),
			...(query.estado ? { estado: query.estado as EstadoEvento } : {}),
		},
		skip: Number(query.offset ?? 0),
		take: Math.min(Number(query.limit ?? 10), 50),
		orderBy: { creado_en: "desc" },
		include: {
			categoria: true,
			recursos: { select: { uri: true, tipo: true, orden: true }, orderBy: { orden: "asc" } },
		},
	});

	return eventos;
}

/**
 * Valida el formulario, crea el evento y sus recursos; limpia los archivos nuevos si
 * falla el guardado.
 */
export async function crearEvento(
	formularioRecibido: Record<string, unknown>,
	sesion: { id: string; rol: string },
	archivos: string[],
) {
	try {
		const datos = eventos_formulario_scheme.safeParse(formularioRecibido);

		if (!datos.success) {
			throw new BadRequestError(mensajeFormulario(datos.error.issues));
		}

		const evento = await eventosRepository.crear({
			data: {
				...prepararCamposEvento(datos.data),
				estado: datos.data.accion === "revision" ? "PENDIENTE_REVISION" : "BORRADOR",
				id_organizador: Number(sesion.id),
				recursos: {
					createMany: {
						data: archivos.map((uri, orden) => ({ uri: `/publicos/${uri}`, orden })),
					},
				},
			},
			include: { recursos: { orderBy: { orden: "asc" } } },
		});

		return evento;
	} catch (e) {
		await borrar_publicos(archivos);

		throw e;
	}
}

/**
 * Valida propiedad y estado, guarda la edición y detecta cambios concurrentes para no
 * sobrescribirlos.
 */
export async function editarEvento(
	formularioRecibido: Record<string, unknown>,
	id: string,
	sesion: { id: string; rol: string },
	archivos: string[],
) {
	try {
		if (!Number.isInteger(Number(id)) || Number(id) < 1) {
			throw new BadRequestError();
		}

		const datos = eventos_formulario_scheme.safeParse(formularioRecibido);

		if (!datos.success) {
			throw new BadRequestError(mensajeFormulario(datos.error.issues));
		}

		const existente = await eventosRepository.buscar({
			where: { id: Number(id), id_organizador: Number(sesion.id) },
			select: { estado: true, actualizado_en: true, _count: { select: { recursos: true } } },
		});

		if (!existente) {
			throw new NotFoundError();
		}

		const accion = accionAlEditar(existente.estado, datos.data.accion);

		const evento = await eventosRepository
			.editar({
				where: {
					id: Number(id),
					id_organizador: Number(sesion.id),
					estado: existente.estado,
					actualizado_en: existente.actualizado_en,
				},
				data: {
					...prepararCamposEvento(datos.data),
					estado: accion === "revision" ? "PENDIENTE_REVISION" : "BORRADOR",
					motivo_rechazo: null,
					recursos: {
						createMany: {
							data: archivos.map((uri, orden) => ({
								uri: `/publicos/${uri}`,
								orden: existente._count.recursos + orden,
							})),
						},
					},
				},
				include: { recursos: { orderBy: { orden: "asc" } } },
			})
			.catch(conflictoEdicion);

		return evento;
	} catch (e) {
		await borrar_publicos(archivos);

		throw e;
	}
}

/** Elimina un evento perteneciente a la cuenta organizadora autenticada. */
export async function eliminarEvento(id: string, sesion: { id: string; rol: string }) {
	if (!Number.isInteger(Number(id)) || Number(id) < 1) {
		throw new BadRequestError();
	}

	const { count } = await eventosRepository.eliminarPropio({
		where: { id: Number(id), id_organizador: Number(sesion.id) },
	});

	if (count === 0) {
		throw new NotFoundError();
	}
}

/** Actualiza el estado de eventos según las reglas del módulo. */
export async function cambiarEstado(json: unknown, id: string) {
	if (!Number.isInteger(Number(id)) || Number(id) < 1) {
		throw new BadRequestError();
	}

	const datos = eventos_estado_scheme.safeParse(json);

	if (!datos.success) {
		throw new BadRequestError(mensajeFormulario(datos.error.issues));
	}

	if (
		!(await eventosRepository.buscarId({
			where: { id: Number(id) },
			select: { id: true },
		}))
	) {
		throw new NotFoundError();
	}

	const evento = await eventosRepository.editar({
		where: { id: Number(id) },
		data: {
			estado: datos.data.estado,
			motivo_rechazo: datos.data.estado === "RECHAZADO" ? datos.data.motivo_rechazo : null,
		},
		select: { id: true, estado: true, motivo_rechazo: true, actualizado_en: true },
	});

	return evento;
}

/**
 * Aplica las reglas del evento que dependen de varios campos: fechas, coordenadas,
 * precio y envío a revisión.
 */
function validarDatos(datos: Datos) {
	const inicio = new Date(datos.inicio);
	const fin = datos.fin ? new Date(datos.fin) : null;
	if (fin && (Number.isNaN(fin.getTime()) || fin <= inicio)) {
		throw new BadRequestError("La fecha de finalización debe ser posterior al inicio.");
	}
	const parseCoordenada = (valor: string, limite: number): number | null => {
		if (!valor) {
			return null;
		}
		const n = Number(valor);
		if (!Number.isFinite(n) || Math.abs(n) > limite) {
			throw new BadRequestError("Coordenadas inválidas.");
		}
		return n;
	};
	const latitud = parseCoordenada(datos.latitud, 90);
	const longitud = parseCoordenada(datos.longitud, 180);
	if ((latitud === null) !== (longitud === null)) {
		throw new BadRequestError("Ingresá ambas coordenadas.");
	}
	const precio =
		datos.precio_a_confirmar === "true" ? null : datos.precio.trim() ? Number(datos.precio) : null;
	if (precio !== null && (!Number.isFinite(precio) || precio < 0 || precio > 99999999.99)) {
		throw new BadRequestError("Precio inválido.");
	}
	if (datos.accion === "revision") {
		if (!datos.localidad || !datos.direccion || latitud === null || longitud === null) {
			throw new BadRequestError("Para enviar a revisión, completá lugar y ubicación en el mapa.");
		}
		if (
			datos.es_gratuito === "false" &&
			datos.precio_a_confirmar !== "true" &&
			(precio === null || precio <= 0)
		) {
			throw new BadRequestError("Ingresá un precio mayor a cero para entradas pagas.");
		}
	}
	const lugar = [datos.direccion, datos.localidad].filter(Boolean).join(" | ");
	if (lugar.length > 255) {
		throw new BadRequestError("La dirección es demasiado larga.");
	}
	const contacto = JSON.stringify({
		telefono: datos.telefono,
		correo: datos.correo,
		redes: datos.redes,
	});
	if (contacto.length > 255) {
		throw new BadRequestError("Los datos de contacto son demasiado largos.");
	}

	return {
		redes_sociales: datos.redes_sociales,
		titulo: datos.titulo,
		descripcion: datos.descripcion,
		inicio,
		fin,
		id_categoria: datos.id_categoria,
		lugar_evento: lugar || null,
		latitud,
		longitud,
		es_gratuito: datos.es_gratuito === "true",
		precio: datos.es_gratuito === "true" ? null : precio,
		contacto,
		estado: datos.accion === "revision" ? ("PENDIENTE_REVISION" as const) : ("BORRADOR" as const),
		motivo_rechazo: null,
	};
}

/**
 * Normaliza el formulario del organizador y valida sus fechas, coordenadas, precio y
 * datos de contacto.
 */
function transformarBody(body: Record<string, unknown>) {
	const parsed = formulario.safeParse(body);
	if (!parsed.success) {
		throw new BadRequestError(mensajeFormulario(parsed.error.issues));
	}
	return parsed.data;
}

/** Extrae y valida el identificador de la cuenta organizadora autenticada. */
function idOrganizador(sesion: { id: string }) {
	const id = Number(sesion.id);
	if (!Number.isInteger(id) || id <= 0) {
		throw new ForbiddenError();
	}
	return id;
}

/** Comprueba que exista la categoría elegida antes de guardar el evento. */
async function verificarCategoria(id: number) {
	const categoria = await eventosRepository.buscarCategoria({
		where: { id },
		select: { id: true },
	});
	if (!categoria) {
		throw new BadRequestError("Seleccioná una categoría existente.");
	}
}

const incluir = {
	categoria: { select: { id: true, nombre: true } },
	recursos: {
		where: { tipo: "IMAGEN" as const },
		select: { id: true, uri: true, tipo: true },
		orderBy: { orden: "asc" as const },
	},
};

/** Consulta las categorías disponibles en el formulario de eventos. */
export async function categoriasOrganizador() {
	const categorias = await eventosRepository.listarCategorias({
		select: { id: true, nombre: true },
		orderBy: { nombre: "asc" },
	});
	return { categorias };
}

/**
 * Obtiene los eventos de la cuenta autenticada, incluidos sus borradores y estados de
 * revisión.
 */
export async function listarPropios(sesion: { id: string; rol: string }) {
	const eventos = await eventosRepository.listar({
		where: { id_organizador: idOrganizador(sesion) },
		include: incluir,
		orderBy: { creado_en: "desc" },
	});
	return { eventos };
}

/** Obtiene un evento para editarlo solo si pertenece a la cuenta autenticada. */
export async function detallePropio(valorId: string, sesion: { id: string; rol: string }) {
	const id = Number(valorId);
	if (!Number.isInteger(id) || id <= 0) {
		throw new BadRequestError("Identificador inválido.");
	}
	const evento = await eventosRepository.buscar({
		where: { id, id_organizador: idOrganizador(sesion) },
		include: incluir,
	});
	if (!evento) {
		throw new NotFoundError("No se encontró el evento.");
	}
	return { evento };
}

/** Guarda un evento desde el panel del organizador y aplica las reglas de borrador o revisión. */
export async function crearPropio(
	formularioRecibido: Record<string, unknown>,
	sesion: { id: string; rol: string },
	archivos: string[],
) {
	const recursos = archivos;
	if (recursos.length > 5) {
		await borrar_publicos(recursos);
		throw new BadRequestError("Podés agregar hasta cinco imágenes por operación.");
	}
	const datos = validarDatos(transformarBody(formularioRecibido));
	await verificarCategoria(datos.id_categoria);
	const evento = await eventosRepository.crear({
		data: {
			...datos,
			id_organizador: idOrganizador(sesion),
			recursos: {
				create: recursos.map((nombre, orden) => ({
					uri: `/api/archivos/publicos/${nombre}`,
					tipo: "IMAGEN" as const,
					orden,
				})),
			},
		},
		include: incluir,
	});
	return { evento };
}

/**
 * Actualiza un evento propio y sus imágenes. Si estaba publicado, debe pasar otra vez
 * por revisión.
 */
export async function editarPropio(
	formularioRecibido: Record<string, unknown>,
	valorId: string,
	sesion: { id: string; rol: string },
	archivos: string[],
) {
	const recursos = archivos;
	if (recursos.length > 5) {
		await borrar_publicos(recursos);
		throw new BadRequestError("Podés agregar hasta cinco imágenes por operación.");
	}
	const id = Number(valorId);
	if (!Number.isInteger(id) || id <= 0) {
		throw new BadRequestError("Identificador inválido.");
	}
	const actual = await eventosRepository.buscar({
		where: { id, id_organizador: idOrganizador(sesion) },
		select: {
			id: true,
			estado: true,
			actualizado_en: true,
			_count: { select: { recursos: true } },
		},
	});
	if (!actual) {
		throw new NotFoundError("No se encontró el evento.");
	}
	const recibidos = transformarBody(formularioRecibido);
	recibidos.accion = accionAlEditar(actual.estado, recibidos.accion);
	const datos = validarDatos(recibidos);
	await verificarCategoria(datos.id_categoria);
	const evento = await eventosRepository
		.editar({
			where: {
				id,
				id_organizador: idOrganizador(sesion),
				estado: actual.estado,
				actualizado_en: actual.actualizado_en,
			},
			data: {
				...datos,
				recursos: {
					create: recursos.map((nombre, indice) => ({
						uri: `/api/archivos/publicos/${nombre}`,
						tipo: "IMAGEN" as const,
						orden: actual._count.recursos + indice,
					})),
				},
			},
			include: incluir,
		})
		.catch(conflictoEdicion);
	return { evento };
}

/** Elimina un evento como administrador y limpia sus archivos asociados. */
export async function eliminarAdmin(valorId: string) {
	const id = idValido(valorId);
	if (!id) {
		throw new BadRequestError("Identificador inválido.");
	}
	const archivos = await eventosRepository.eliminarDefinitivamente(id);
	if (!archivos) {
		throw new NotFoundError("No se encontró el evento.");
	}
	await limpiarArchivosCuenta({ recursos: archivos });
}

/** Convierte un conflicto de guardado concurrente en un error comprensible para el usuario. */
function conflictoEdicion(error: unknown): never {
	if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
		throw new ConflictError(
			"El evento cambió mientras lo editabas. Recargá la página e intentá nuevamente.",
		);
	}
	throw error;
}
