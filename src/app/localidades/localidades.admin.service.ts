import { formularioLocalidad as formulario } from "./localidades.admin.schema.js";
import * as localidadRepository from "./localidades.repository.js";
import * as transacciones from "./localidades.admin.repository.js";
import * as ubicacionRepository from "../ubicaciones/ubicaciones.repository.js";
import * as usuarioRepository from "../usuarios/usuarios.repository.js";
import { BadRequestError, ConflictError, NotFoundError } from "../../configuracion/AppError.js";
import { borrar_publicos } from "../../middleware/Archivos.js";

/**
 * Convierte el formulario de localidad en los valores que se guardarán, validando las
 * coordenadas juntas.
 */
function datos(body: Record<string, unknown>) {
	const parsed = formulario.safeParse(body);
	if (!parsed.success) {
		throw new BadRequestError("Revisá el nombre, slug y demás datos de la localidad.");
	}
	const { latitud, longitud, quitar_icono, ...campos } = parsed.data;
	if (Boolean(latitud) !== Boolean(longitud)) {
		throw new BadRequestError("Completá ambas coordenadas o dejá ambas vacías.");
	}
	const lat = latitud ? Number(latitud) : null;
	const lon = longitud ? Number(longitud) : null;
	if (
		(lat !== null && (!Number.isFinite(lat) || Math.abs(lat) > 90)) ||
		(lon !== null && (!Number.isFinite(lon) || Math.abs(lon) > 180))
	) {
		throw new BadRequestError("Las coordenadas no son válidas.");
	}
	return {
		...campos,
		descripcion: campos.descripcion || null,
		latitud: lat,
		longitud: lon,
		quitar_icono: quitar_icono === "true",
	};
}

/** Convierte el identificador del formulario y rechaza los valores inválidos. */
const idNumero = (valor: string) => {
	const id = Number(valor);
	if (!Number.isSafeInteger(id) || id < 1) {
		throw new BadRequestError();
	}
	return id;
};

/** Reconoce un conflicto de unicidad de Prisma sin ocultar otros errores. */
const esDuplicado = (error: unknown) => {
	return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
};

/**
 * Prepara la localidad para la respuesta, convirtiendo las coordenadas y la referencia
 * de su imagen.
 */
const serializar = (localidad: {
	id: number;
	slug: string;
	nombre: string;
	descripcion: string | null;
	latitud: unknown;
	longitud: unknown;
	icono: string | null;
	estado: string;
}) => {
	return {
		...localidad,
		latitud: localidad.latitud === null ? null : Number(localidad.latitud),
		longitud: localidad.longitud === null ? null : Number(localidad.longitud),
		icono: localidad.icono ? "/api/admin/localidades/" + localidad.id + "/icono" : null,
	};
};

/** Consulta localidades con los filtros indicados. */
export async function listar() {
	const localidades = await localidadRepository.findMany({
		orderBy: [{ nombre: "asc" }, { id: "asc" }],
	});
	return localidades.map(serializar);
}

/** Consulta la referencia de la imagen de una localidad por su identificador. */
export async function icono(valorId: string) {
	const localidad = await localidadRepository.findUnique({
		where: { id: idNumero(valorId) },
		select: { icono: true },
	});
	if (!localidad) {
		throw new NotFoundError();
	}
	return localidad.icono;
}

/** Valida y guarda localidades aplicando las reglas del módulo. */
export async function crear(formulario: Record<string, unknown>, archivos: string[]) {
	const entrada = datos(formulario);
	const { quitar_icono: _quitar, ...campos } = entrada;
	const icono = archivos[0] ?? null;
	try {
		const localidad = await localidadRepository.create({ data: { ...campos, icono } });
		return serializar(localidad);
	} catch (error) {
		if (esDuplicado(error)) {
			throw new ConflictError("El nombre o el slug ya existe.");
		}
		throw error;
	}
}

/** Valida y actualiza localidades sin omitir las comprobaciones del módulo. */
export async function editar(
	valorId: string,
	formulario: Record<string, unknown>,
	archivos: string[],
) {
	const id = idNumero(valorId);
	const anterior = await localidadRepository.findUnique({ where: { id } });
	if (!anterior) {
		throw new NotFoundError();
	}
	const entrada = datos(formulario);
	const { quitar_icono, ...campos } = entrada;
	const nuevoIcono = archivos[0];
	if (quitar_icono && nuevoIcono) {
		throw new BadRequestError("Elegí entre quitar o reemplazar el icono.");
	}
	try {
		const localidad = await transacciones.actualizarLocalidad(
			id,
			campos,
			anterior,
			nuevoIcono,
			quitar_icono,
		);
		if (anterior.icono && anterior.icono !== localidad.icono) {
			await borrar_publicos([anterior.icono]);
		}
		return serializar(localidad);
	} catch (error) {
		if (esDuplicado(error)) {
			throw new ConflictError("El nombre o el slug ya existe.");
		}
		throw error;
	}
}

/** Comprueba las reglas de eliminación de localidades antes de borrar sus datos. */
export async function eliminar(valorId: string) {
	const id = idNumero(valorId);
	const localidad = await localidadRepository.findUnique({ where: { id } });
	if (!localidad) {
		throw new NotFoundError();
	}
	const [lugares, usuarios] = await Promise.all([
		ubicacionRepository.count({ where: { localidad: localidad.nombre } }),
		usuarioRepository.count({ where: { localidad: localidad.nombre } }),
	]);
	if (lugares || usuarios) {
		throw new ConflictError("Esta localidad está en uso. Podés ocultarla.");
	}
	await localidadRepository.eliminar({ where: { id } });
	if (localidad.icono) {
		await borrar_publicos([localidad.icono]);
	}
	return null;
}
