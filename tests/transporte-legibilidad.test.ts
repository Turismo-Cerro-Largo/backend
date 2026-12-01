import { beforeEach, describe, expect, it, vi } from "vitest";

const repositorios = vi.hoisted(() => ({
	empresas: {
		findUnique: vi.fn(),
		findFirst: vi.fn(),
		findMany: vi.fn(),
		create: vi.fn(),
		update: vi.fn(),
		eliminar: vi.fn(),
	},
	horarios: {
		findUnique: vi.fn(),
		findMany: vi.fn(),
		create: vi.fn(),
		update: vi.fn(),
		count: vi.fn(),
		eliminar: vi.fn(),
	},
}));

vi.mock("../src/app/transporte/empresas.repository.js", () => repositorios.empresas);
vi.mock("../src/app/transporte/horarios.repository.js", () => repositorios.horarios);

import {
	crearHorario,
	detalleHorario,
	eliminarEmpresa,
	listarHorariosAdmin,
} from "../src/app/transporte/transporte.service.js";

beforeEach(() => vi.resetAllMocks());

describe("transporte después de la limpieza de código", () => {
	it("conserva HH:mm, el precio numérico y la empresa al preparar la respuesta", async () => {
		repositorios.horarios.findMany.mockResolvedValue([
			{
				id: 5,
				hora_salida: new Date("1970-01-01T08:30:00Z"),
				hora_llegada: null,
				precio: { toString: () => "150.50" },
				empresa: { id: 1, nombre: "Empresa de prueba" },
			},
		]);
		const resultado = await listarHorariosAdmin();
		expect(resultado.horarios[0]).toMatchObject({
			hora_salida: "08:30",
			hora_llegada: null,
			precio: 150.5,
			empresa: { id: 1, nombre: "Empresa de prueba" },
		});
	});

	it("mantiene ocultos los horarios no publicados", async () => {
		repositorios.horarios.findUnique.mockResolvedValue({ estado: "OCULTADO" });
		await expect(detalleHorario("5")).rejects.toMatchObject({ statusCode: 404 });
	});

	it("rechaza horas inválidas antes de guardar", async () => {
		await expect(crearHorario({ hora_salida: "99:99" })).rejects.toMatchObject({ statusCode: 400 });
		expect(repositorios.horarios.create).not.toHaveBeenCalled();
	});

	it("no elimina una empresa que todavía tiene horarios", async () => {
		repositorios.empresas.findUnique.mockResolvedValue({ id: 1 });
		repositorios.horarios.count.mockResolvedValue(2);
		await expect(eliminarEmpresa("1")).rejects.toMatchObject({ statusCode: 409 });
		expect(repositorios.empresas.eliminar).not.toHaveBeenCalled();
	});
});
