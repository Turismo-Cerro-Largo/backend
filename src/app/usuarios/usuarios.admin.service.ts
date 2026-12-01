import { hash } from "../../services/password.service.js";
import { limpiarArchivosCuenta } from "../shared/limpiar-archivos-cuenta.js";
import { ForbiddenError } from "../../configuracion/AppError.js";
import { correoEnUso } from "../shared/correo-en-uso.js";
import { administradorSchema } from "./usuarios.admin.schema.js";
import { gestionarAcceso } from "../shared/acceso-admin.service.js";
import type { EstadoAcceso } from "../../configuracion/generated/prisma/enums.js";
import {
	cambiarAcceso as persistirAcceso,
	findUnique as buscarCuenta,
} from "./usuarios.repository.js";
import * as usuarioRepository from "./usuarios.repository.js";
import * as favoritoRepository from "../favoritos/favoritos.repository.js";
import { BadRequestError, ConflictError, NotFoundError } from "../../configuracion/AppError.js";

/** Convierte un parametro de paginacion y comprueba sus limites antes de consultar la base. */
const entero = (v: string | undefined, porDefecto: number, max: number) => {
	if (v === undefined) {
		return porDefecto;
	}

	const n = Number(v);

	if (!Number.isSafeInteger(n) || n < 0 || n > max) {
		throw new BadRequestError();
	}

	return n;
};

/**
 * Devuelve un entero positivo seguro o null si el parametro no representa un
 * identificador valido.
 */
const idValido = (valor: string) => {
	const id = Number(valor);

	if (!Number.isSafeInteger(id) || id < 1) {
		throw new BadRequestError("ID de usuario inválido.");
	}

	return id;
};

const camposLista = {
	estado_acceso: true,
	id: true,
	nombres: true,
	apellidos: true,
	email: true,
	departamento: true,
	rol: true,
	creado_en: true,
	_count: {
		select: {
			comentarios: true,
			favoritos: true,
		},
	},
} as const;

/** Consulta usuarios con los filtros indicados. */
export async function listar(query: Record<string, string | undefined>) {
	const buscar = (query.buscar || "").trim();
	const departamento = (query.departamento || "").trim();
	const rol = query.rol || "";

	if (
		buscar.length > 100 ||
		departamento.length > 100 ||
		(rol && rol !== "TURISTA" && rol !== "ADMINISTRADOR")
	) {
		throw new BadRequestError();
	}

	const offset = entero(query.offset, 0, 1000000);

	const limit = Math.max(1, entero(query.limit, 12, 50));

	const where = {
		...(rol
			? {
					rol: rol as "TURISTA" | "ADMINISTRADOR",
				}
			: {}),

		...(departamento ? { departamento } : {}),

		...(buscar
			? {
					OR: [
						{
							nombres: {
								contains: buscar,
								mode: "insensitive" as const,
							},
						},
						{
							apellidos: {
								contains: buscar,
								mode: "insensitive" as const,
							},
						},
						{
							email: {
								contains: buscar,
								mode: "insensitive" as const,
							},
						},
					],
				}
			: {}),
	};

	const [usuarios, total, turistas, administradores, recientes] = await Promise.all([
		usuarioRepository.findMany({
			where,
			orderBy: {
				creado_en: "desc",
			},
			skip: offset,
			take: limit,
			select: camposLista,
		}),

		usuarioRepository.count({ where }),

		usuarioRepository.count({
			where: { rol: "TURISTA" },
		}),

		usuarioRepository.count({
			where: { rol: "ADMINISTRADOR" },
		}),

		usuarioRepository.count({
			where: {
				creado_en: {
					gte: new Date(Date.now() - 30 * 86400000),
				},
			},
		}),
	]);

	return {
		usuarios,
		total,
		offset,
		limit,
		resumen: {
			turistas,
			administradores,
			recientes,
		},
	};
}

/** Consulta los lugares guardados por la cuenta indicada. */
export async function favoritos(valorId: string, query: Record<string, string | undefined>) {
	const id = idValido(valorId);

	const offset = entero(query.offset, 0, 1000000);

	const limit = Math.max(1, entero(query.limit, 12, 50));

	// Verificar que el usuario exista.
	const usuario = await usuarioRepository.findUnique({
		where: { id },
		select: {
			id: true,
			nombres: true,
			apellidos: true,
			email: true,
		},
	});

	if (!usuario) {
		throw new NotFoundError();
	}

	// Obtener favoritos y total.
	const [favoritos, total] = await Promise.all([
		favoritoRepository.findMany({
			where: {
				id_usuario: id,
			},

			orderBy: [{ creado_en: "desc" }, { id: "desc" }],

			skip: offset,
			take: limit,

			select: {
				id: true,
				creado_en: true,

				ubicacion: {
					select: {
						id: true,
						nombre: true,
						descripcion: true,
						direccion: true,
						localidad: true,
						telefono: true,
						sitio_web: true,
						horario: true,
						latitud: true,
						longitud: true,
						estado: true,

						categoria: {
							select: {
								id: true,
								nombre: true,
							},
						},

						recursos: {
							select: {
								uri: true,
								tipo: true,
								orden: true,
							},
							orderBy: {
								orden: "asc",
							},
						},
					},
				},
			},
		}),

		favoritoRepository.count({
			where: {
				id_usuario: id,
			},
		}),
	]);

	return {
		usuario,
		favoritos,
		total,
		offset,
		limit,
	};
}

/** Busca la ficha de usuarios y rechaza un recurso inexistente. */
export async function detalle(valorId: string) {
	const id = idValido(valorId);

	const usuario = await usuarioRepository.findUnique({
		where: { id },

		select: {
			...camposLista,
			telefono: true,
			fecha_nacimiento: true,
			genero: true,
			cedula: true,
		},
	});

	if (!usuario) {
		throw new NotFoundError();
	}

	return usuario;
}

/** Aplica las reglas compartidas para bloquear o habilitar la cuenta indicada. */
export const cambiarAcceso = (id: string, estado: EstadoAcceso) => {
	return gestionarAcceso(id, estado, { cambiarAcceso: persistirAcceso, findUnique: buscarCuenta });
};

/** Comprueba las reglas de eliminacion de usuarios antes de borrar sus datos. */
export async function eliminar(valorId: string) {
	const id = idValido(valorId);
	const cuenta = await usuarioRepository.findUnique({ where: { id }, select: { rol: true } });
	if (!cuenta) {
		throw new NotFoundError();
	}
	if (cuenta.rol !== "TURISTA") {
		throw new ForbiddenError("No se puede eliminar una cuenta administradora.");
	}
	const archivos = await usuarioRepository.eliminarDefinitivamente(id);
	if (!archivos) {
		throw new NotFoundError();
	}
	await limpiarArchivosCuenta(archivos);
}

/**
 * Crea una cuenta administradora con contrasena protegida; la respuesta nunca incluye el
 * hash.
 */
export async function crearAdministrador(body: unknown) {
	const datos = administradorSchema.safeParse(body);
	if (!datos.success) {
		throw new BadRequestError("Revisá el nombre, el correo y la contraseña.");
	}
	const { password, ...perfil } = datos.data;
	if (await correoEnUso(perfil.email)) {
		throw new ConflictError("Ese correo ya está registrado.");
	}
	const passhash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
	try {
		return await usuarioRepository.create({
			data: { ...perfil, passhash, rol: "ADMINISTRADOR", email_verificado: true },
			select: { id: true, nombres: true, apellidos: true, email: true, rol: true },
		});
	} catch (error) {
		if ((error as { code?: string }).code === "P2002") {
			throw new ConflictError("Ese correo ya está registrado.");
		}
		throw error;
	}
}
