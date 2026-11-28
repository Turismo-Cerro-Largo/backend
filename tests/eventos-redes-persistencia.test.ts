import { beforeEach, describe, expect, it, vi } from "vitest";
const repo = vi.hoisted(() => ({ buscar: vi.fn(), buscarCategoria: vi.fn(), crear: vi.fn(), editar: vi.fn() }));
vi.mock("../src/app/eventos/eventos.repository.js", () => repo);
vi.mock("../src/middleware/Archivos.js", () => ({ borrar_publicos: vi.fn() }));
vi.mock("../src/app/shared/limpiar-archivos-cuenta.js", () => ({ limpiarArchivosCuenta: vi.fn() }));
vi.mock("../src/app/categorias/categoria-svg.js", () => ({ categoriaPublica: vi.fn() }));
import { crearPropio, editarPropio, crearEvento, editarEvento } from "../src/app/eventos/eventos.service.js";
const base = { titulo: "Evento de prueba", descripcion: "Descripción suficiente", inicio: "2030-01-01T18:00:00Z", id_categoria: "1", es_gratuito: "true", accion: "borrador" };
const cuenta = { id: "7", rol: "ORGANIZADOR" };
const redes = JSON.stringify([{ tipo: "INSTAGRAM", nombre: "Primera", url: "https://instagram.com/primera/" }, { tipo: "INSTAGRAM", nombre: "Segunda", url: "https://instagram.com/segunda/" }]);
beforeEach(() => {
    vi.clearAllMocks();
    repo.buscarCategoria.mockResolvedValue({ id: 1 });
    repo.buscar.mockResolvedValue({ estado: "BORRADOR", actualizado_en: new Date(), _count: { recursos: 0 } });
    repo.crear.mockImplementation(async args => ({ id: 1, ...args.data }));
    repo.editar.mockImplementation(async args => ({ id: 1, ...args.data }));
});
describe("Persistencia de redes en eventos", () => {
    it("guarda ambas cuentas en los dos flujos de creación", async () => {
        await crearPropio({ ...base, redes_sociales: redes }, cuenta, []);
        await crearEvento({ ...base, redes_sociales: redes }, cuenta, []);
        for (const [args] of repo.crear.mock.calls) {
            expect(args.data.redes_sociales).toHaveLength(2);
            expect(args.data.redes_sociales[1].url).toBe("https://www.instagram.com/segunda/");
        }
    });
    it("actualiza y permite quitar todos los enlaces en ambos editores", async () => {
        await editarPropio({ ...base, redes_sociales: redes }, "1", cuenta, []);
        await editarEvento({ ...base, redes_sociales: "[]" }, "1", cuenta, []);
        expect(repo.editar.mock.calls[0][0].data.redes_sociales).toHaveLength(2);
        expect(repo.editar.mock.calls[1][0].data.redes_sociales).toEqual([]);
    });
    it("un editor anterior no reemplaza las redes existentes", async () => {
        await editarPropio(base, "1", cuenta, []);
        expect(repo.editar.mock.calls[0][0].data.redes_sociales).toBeUndefined();
    });
    it("rechaza un destino inseguro antes de escribir en el repositorio", async () => {
        await expect(crearPropio({ ...base, redes_sociales: JSON.stringify([{ tipo: "INSTAGRAM", url: "https://evil.example" }]) }, cuenta, [])).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining("redes sociales") });
        expect(repo.crear).not.toHaveBeenCalled();
    });
});
