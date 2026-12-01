import { BadRequestError, ConflictError, NotFoundError } from "../../configuracion/AppError.js";
import * as repository from "./categorias.repository.js";
import { categoria_scheme } from "./categorias.scheme.js";
import { limpiarSvg, versionIcono, categoriaPublica } from "./categoria-svg.js";

/** Convierte el identificador recibido y rechaza números que no son enteros positivos seguros. */
export function validarId(valor: string) {
	const id = Number(valor);
	if (!Number.isSafeInteger(id) || id < 1) {
		throw new BadRequestError();
	}
	return id;
}

/** Valida el formulario de categoría, sanitiza el SVG y calcula la versión del dibujo. */
function validarDatos(body: unknown) {
	const resultado = categoria_scheme.safeParse(body);
	if (!resultado.success) {
		throw new BadRequestError("Revisá el nombre, la descripción, el SVG y el color del marcador.");
	}
	const icono = limpiarSvg(resultado.data.icono);
	return { ...resultado.data, icono, icono_version: versionIcono(icono) };
}

/** Consulta categorías con los filtros indicados. */
export async function listar() {
	const categorias = await repository.listar();
	return { categorias: categorias.map(categoriaPublica), total: categorias.length };
}

/** Busca categorías mediante el identificador recibido. */
export async function buscar(id: number) {
	const categoria = await repository.buscar(id);
	if (!categoria) {
		throw new NotFoundError();
	}
	return categoriaPublica(categoria);
}

/** Valida y guarda categorías aplicando las reglas del módulo. */
export async function crear(body: unknown) {
	const datos = validarDatos(body);
	if (await repository.buscarPorNombre(datos.nombre)) {
		throw new ConflictError();
	}
	return repository.crear(datos);
}

/** Valida y actualiza categorías sin omitir las comprobaciones del módulo. */
export async function editar(id: number, body: unknown) {
	const datos = validarDatos(body);
	await buscar(id);
	const existente = await repository.buscarPorNombre(datos.nombre);
	if (existente && existente.id !== id) {
		throw new ConflictError();
	}
	return repository.editar(id, datos);
}

/** Comprueba las reglas de eliminación de categorías antes de borrar sus datos. */
export async function eliminar(id: number) {
	const { _count } = await buscar(id);
	if (_count.eventos || _count.ubicaciones) {
		throw new ConflictError();
	}
	await repository.eliminar(id);
}

/** Sanitiza un marcador para previsualizarlo sin guardar cambios en la base. */
export const vistaPrevia = (body: unknown) => {
	return {
		icono: limpiarSvg((body as { icono?: unknown } | null)?.icono),
	};
};

/** Busca la imagen o el icono solicitado y rechaza el contenido que no está disponible. */
export async function obtenerIcono(id: number) {
	const categoria = await repository.buscarIcono(id);
	if (!categoria?.icono) {
		throw new NotFoundError();
	}
	return { svg: categoria.icono, version: versionIcono(categoria.icono) };
}
