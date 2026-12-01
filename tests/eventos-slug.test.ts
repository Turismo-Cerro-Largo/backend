import { beforeEach, describe, expect, it, vi } from "vitest";
import { slugEvento } from "../src/app/eventos/eventos-slug.js";
const { evento } = vi.hoisted(() => ({ evento: { create: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn() } }));
vi.mock("../src/configuracion/db.js", () => ({ prisma: { evento } }));
import { asignarSlug, buscarPublicado, crear } from "../src/app/eventos/eventos.repository.js";
beforeEach(() => vi.clearAllMocks());
describe("URLs públicas de eventos", () => {
 it("normaliza acentos, signos y espacios", () => {
  expect(slugEvento("Inauguración del Auditorio Melo")).toBe("inauguracion-del-auditorio-melo");
  expect(slugEvento("  Música, Ñandú & Río  ")).toBe("musica-nandu-rio");
  expect(slugEvento("🎉")).toBe("evento-cerro-largo");
  expect(slugEvento("123")).toBe("evento-123");
  expect(slugEvento("Carnaval Melo 2026")).toBe("evento-carnaval-melo-2026");
  expect(slugEvento("a".repeat(500))).toHaveLength(150);
 });
 it("conserva el enlace al editar el título", async () => {
  expect((await asignarSlug({id:1,titulo:"Otro título",slug:"titulo-original"})).slug).toBe("titulo-original");
  expect(evento.updateMany).not.toHaveBeenCalled();
 });
 it("resuelve títulos repetidos sin sobrescribir enlaces", async () => {
  evento.updateMany.mockRejectedValueOnce({code:"P2002"}).mockResolvedValueOnce({count:1});
  expect((await asignarSlug({id:2,titulo:"Feria de Melo",slug:null})).slug).toBe("feria-de-melo-2");
 });
 it("respeta una asignación concurrente", async () => {
  evento.updateMany.mockResolvedValue({count:0});
  evento.findUniqueOrThrow.mockResolvedValue({slug:"feria-asignada"});
  expect((await asignarSlug({id:1,titulo:"Feria",slug:null})).slug).toBe("feria-asignada");
 });
 it("restringe consultas por slug e ID a eventos publicados", async () => {
  await buscarPublicado("feria-de-melo"); await buscarPublicado(7);
  expect(evento.findFirst.mock.calls[0][0].where).toEqual({slug:"feria-de-melo",estado:"PUBLICADO"});
  expect(evento.findFirst.mock.calls[1][0].where).toEqual({id:7,estado:"PUBLICADO"});
 });
 it("crea el evento junto con su slug único", async () => {
  evento.create.mockRejectedValueOnce({code:"P2002",meta:{target:["slug"]}}).mockResolvedValueOnce({id:8,slug:"feria-2"});
  const data={titulo:"Feria",descripcion:"Feria",inicio:new Date(),id_categoria:1,id_organizador:1};
  await crear({data});
  expect(evento.create.mock.calls[1][0].data.slug).toBe("feria-2");
 });
 it("no oculta fallos ajenos al slug", async () => {
  evento.create.mockRejectedValue({code:"P2003"});
  await expect(crear({data:{titulo:"Feria",descripcion:"Feria",inicio:new Date(),id_categoria:1,id_organizador:1}})).rejects.toEqual({code:"P2003"});
 });
});
