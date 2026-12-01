import * as empresaTransporteRepository from "./empresas.repository.js";
import * as horarioOmnibusRepository from "./horarios.repository.js";
import type { z } from "zod";
import type { HorarioOmnibus } from "../../configuracion/generated/prisma/client.js";
import { empresaSchema, horarioSchema, estadoHorarioSchema } from "./transporte.schema.js";
import { BadRequestError, ConflictError, NotFoundError } from "../../configuracion/AppError.js";

/** Convierte el identificador recibido y rechaza números que no son enteros positivos seguros. */
const validarId = (id: string) => {
	const numero = Number(id);
	if (!Number.isSafeInteger(numero) || numero < 1) {
		throw new BadRequestError("ID inválido.");
	}
	return numero;
};

/** Convierte HH:mm a una fecha de referencia UTC; no representa el día de un viaje. */
const convertirHoraSql = (hora: string | null) => {
	return hora === null ? null : new Date(`1970-01-01T${hora}:00.000Z`);
};

/** Presenta una hora guardada en UTC como HH:mm, sin agregar una fecha. */
const formatearHora = (hora: Date | null) => {
	return hora
		? `${String(hora.getUTCHours()).padStart(2, "0")}:${String(hora.getUTCMinutes()).padStart(2, "0")}`
		: null;
};

/** Convierte las horas SQL y el precio al formato que consume el frontend. */
function serializarHorario<
	Horario extends Pick<HorarioOmnibus, "hora_salida" | "hora_llegada" | "precio">,
>(horario: Horario) {
	return {
		...horario,
		hora_salida: formatearHora(horario.hora_salida),
		hora_llegada: formatearHora(horario.hora_llegada),
		precio: horario.precio === null ? null : Number(horario.precio),
	};
}

/**
 * Valida el cuerpo con Zod y conserva los tipos del esquema para evitar conversiones
 * inseguras.
 */
function validarCuerpo<Datos>(cuerpo: unknown, esquema: z.ZodType<Datos>): Datos {
	const resultado = esquema.safeParse(cuerpo);
	if (!resultado.success) {
		const mensaje = resultado.error.issues.map((problema) => problema.message).join(". ");
		throw new BadRequestError(mensaje);
	}
	return resultado.data;
}

/** Lista las empresas de transporte ordenadas por nombre. */
export async function listarEmpresas() {
	const empresas = await empresaTransporteRepository.findMany({
		orderBy: { nombre: "asc" },
		include: { _count: { select: { horarios: true } } },
	});
	return { empresas };
}

/** Busca una empresa e incluye cuántos horarios tiene asociados. */
export async function detalleEmpresa(valorId: string) {
	const empresa = await empresaTransporteRepository.findUnique({
		where: { id: validarId(valorId) },
		include: { _count: { select: { horarios: true } } },
	});
	if (!empresa) {
		throw new NotFoundError();
	}
	return empresa;
}

/** Valida los datos y crea una empresa si no existe otra con el mismo nombre. */
export async function crearEmpresa(json: unknown) {
	const datos = validarCuerpo(json, empresaSchema);
	const empresaExistente = await empresaTransporteRepository.findFirst({
		where: { nombre: datos.nombre },
	});
	if (empresaExistente) {
		throw new ConflictError();
	}
	const empresa = await empresaTransporteRepository.create({
		data: {
			nombre: datos.nombre,
			telefono: datos.telefono || null,
			sitio_web: datos.sitio_web || null,
		},
	});
	return empresa;
}

/** Actualiza los datos de una empresa existente sin repetir el nombre de otra. */
export async function editarEmpresa(valorId: string, json: unknown) {
	const id = validarId(valorId);
	const datos = validarCuerpo(json, empresaSchema);
	if (!(await empresaTransporteRepository.findUnique({ where: { id } }))) {
		throw new NotFoundError();
	}
	if (
		await empresaTransporteRepository.findFirst({ where: { nombre: datos.nombre, NOT: { id } } })
	) {
		throw new ConflictError();
	}
	return await empresaTransporteRepository.update({
		where: { id },
		data: {
			nombre: datos.nombre,
			telefono: datos.telefono || null,
			sitio_web: datos.sitio_web || null,
		},
	});
}

/** Elimina una empresa únicamente cuando no tiene horarios asociados. */
export async function eliminarEmpresa(valorId: string) {
	const id = validarId(valorId);
	if (!(await empresaTransporteRepository.findUnique({ where: { id } }))) {
		throw new NotFoundError();
	}
	if (await horarioOmnibusRepository.count({ where: { id_empresa: id } })) {
		throw new ConflictError(
			"La empresa tiene horarios asociados. Eliminá o reasigná los horarios primero.",
		);
	}
	await empresaTransporteRepository.eliminar({ where: { id } });
	return { ok: true };
}

/** Consulta horarios publicados y ocultos para el panel administrativo. */
export async function listarHorariosAdmin() {
	const horarios = await horarioOmnibusRepository.findMany({
		orderBy: { id: "desc" },
		include: { empresa: { select: { id: true, nombre: true } } },
	});
	return { horarios: horarios.map(serializarHorario) };
}

/** Devuelve un horario únicamente si está publicado. */
export async function detalleHorario(valorId: string) {
	const horario = await horarioOmnibusRepository.findUnique({
		where: { id: validarId(valorId) },
		include: { empresa: { select: { id: true, nombre: true } } },
	});
	if (!horario || horario.estado !== "PUBLICADO") {
		throw new NotFoundError();
	}
	return serializarHorario(horario);
}

/** Valida la empresa y convierte las horas del formulario antes de guardar el horario. */
export async function crearHorario(json: unknown) {
	const datos = validarCuerpo(json, horarioSchema);
	if (!(await empresaTransporteRepository.findUnique({ where: { id: datos.id_empresa } }))) {
		throw new BadRequestError("La empresa no existe.");
	}
	const horario = await horarioOmnibusRepository.create({
		data: {
			...datos,
			hora_salida: convertirHoraSql(datos.hora_salida)!,
			hora_llegada: convertirHoraSql(datos.hora_llegada),
		},
		include: { empresa: { select: { id: true, nombre: true } } },
	});
	return serializarHorario(horario);
}

/** Actualiza un horario existente después de comprobar su empresa y sus datos. */
export async function editarHorario(valorId: string, json: unknown) {
	const id = validarId(valorId);
	const datos = validarCuerpo(json, horarioSchema);
	if (!(await horarioOmnibusRepository.findUnique({ where: { id } }))) {
		throw new NotFoundError();
	}
	if (!(await empresaTransporteRepository.findUnique({ where: { id: datos.id_empresa } }))) {
		throw new BadRequestError("La empresa no existe.");
	}
	const horario = await horarioOmnibusRepository.update({
		where: { id },
		data: {
			...datos,
			hora_salida: convertirHoraSql(datos.hora_salida)!,
			hora_llegada: convertirHoraSql(datos.hora_llegada),
		},
		include: { empresa: { select: { id: true, nombre: true } } },
	});
	return serializarHorario(horario);
}

/** Publica u oculta un horario existente. */
export async function cambiarEstadoHorario(valorId: string, json: unknown) {
	const id = validarId(valorId);
	const datos = validarCuerpo(json, estadoHorarioSchema);
	if (!(await horarioOmnibusRepository.findUnique({ where: { id } }))) {
		throw new NotFoundError();
	}
	return serializarHorario(await horarioOmnibusRepository.update({ where: { id }, data: datos }));
}

/** Elimina el horario indicado después de comprobar que existe. */
export async function eliminarHorario(valorId: string) {
	const id = validarId(valorId);
	if (!(await horarioOmnibusRepository.findUnique({ where: { id } }))) {
		throw new NotFoundError();
	}
	await horarioOmnibusRepository.eliminar({ where: { id } });
	return { ok: true };
}

/**
 * Consulta horarios publicados por recorrido y página; devuelve también los orígenes y
 * destinos disponibles.
 */
export async function consultarHorarios(query: Record<string, string | undefined>) {
	const origen = (query.origen || "").trim();
	const destino = (query.destino || "").trim();
	const pagina = Number(query.pagina || 1);
	if (
		origen.length > 120 ||
		destino.length > 120 ||
		!Number.isSafeInteger(pagina) ||
		pagina < 1 ||
		pagina > 10000
	) {
		throw new BadRequestError();
	}
	const where = {
		estado: "PUBLICADO" as const,
		...(origen ? { origen } : {}),
		...(destino ? { destino } : {}),
	};
	const [horarios, total, rutas] = await Promise.all([
		horarioOmnibusRepository.findMany({
			where,
			skip: (pagina - 1) * 12,
			take: 12,
			orderBy: [{ hora_salida: "asc" }, { id: "asc" }],
			select: {
				id: true,
				origen: true,
				destino: true,
				hora_salida: true,
				hora_llegada: true,
				dias: true,
				tipo_servicio: true,
				precio: true,
				empresa: { select: { nombre: true, telefono: true, sitio_web: true } },
			},
		}),
		horarioOmnibusRepository.count({ where }),
		horarioOmnibusRepository.findMany({
			where: { estado: "PUBLICADO" },
			distinct: ["origen", "destino"],
			select: { origen: true, destino: true },
		}),
	]);
	return {
		horarios: horarios.map((horario) => ({
			...horario,
			hora_salida: horario.hora_salida.toISOString().slice(11, 16),
			hora_llegada: horario.hora_llegada?.toISOString().slice(11, 16) || null,
		})),
		total,
		pagina,
		porPagina: 12,
		origenes: [...new Set(rutas.map((r) => r.origen))].sort(),
		destinos: [...new Set(rutas.map((r) => r.destino))].sort(),
	};
}
