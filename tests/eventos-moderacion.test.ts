import { beforeEach, describe, expect, it, vi } from "vitest";
const repo = vi.hoisted(() => ({ buscar:vi.fn(), buscarCategoria:vi.fn(), editar:vi.fn(), buscarId:vi.fn(), eliminarDefinitivamente:vi.fn() }));
const limpiar = vi.hoisted(() => vi.fn());
vi.mock("../src/app/eventos/eventos.repository.js", () => repo);
vi.mock("../src/app/shared/limpiar-archivos-cuenta.js", () => ({limpiarArchivosCuenta:limpiar}));
vi.mock("../src/middleware/Archivos.js", () => ({borrar_publicos:vi.fn()}));
vi.mock("../src/app/categorias/categoria-svg.js", () => ({categoriaPublica:vi.fn()}));
import { editarPropio, editarEvento, cambiarEstado, eliminarAdmin } from "../src/app/eventos/eventos.service.js";
const sesion={id:"7",rol:"ORGANIZADOR"};
const fecha=new Date("2026-11-28T12:00:00Z");
const datos={titulo:"Feria de Melo",descripcion:"Descripción de la feria",inicio:"2030-01-01T18:00:00-03:00",id_categoria:"3",localidad:"Melo",direccion:"Parque Rivera",latitud:"-32.37",longitud:"-54.18",es_gratuito:"true",accion:"borrador"};
beforeEach(()=>{
 vi.clearAllMocks();
 repo.buscar.mockResolvedValue({id:2,estado:"PUBLICADO",actualizado_en:fecha,_count:{recursos:1}});
 repo.buscarCategoria.mockResolvedValue({id:3});
 repo.editar.mockImplementation(async args=>({id:2,...args.data}));
});
describe("Edición y moderación de eventos",()=>{
 it("editar un publicado lo devuelve a revisión incluso enviando borrador",async()=>{
  const r=await editarPropio(datos,"2",sesion,[]);
  expect(r.evento.estado).toBe("PENDIENTE_REVISION");
  expect(repo.editar.mock.calls[0][0].where).toMatchObject({id:2,id_organizador:7,estado:"PUBLICADO",actualizado_en:fecha});
  expect(repo.editar.mock.calls[0][0].data.motivo_rechazo).toBeNull();
  expect(repo.editar.mock.calls[0][0].data.slug).toBeUndefined();
 });
 it("agrega imágenes con un orden válido sin desbordar el entero de la base",async()=>{
  await editarPropio(datos,"2",sesion,["archivo.jpg"]);
  expect(repo.editar.mock.calls[0][0].data.recursos.create[0].orden).toBe(1);
 });
 it("conserva entrada a confirmar al editar un publicado sin importe",async()=>{
  const r=await editarPropio({...datos,es_gratuito:"false",precio:"",precio_a_confirmar:"true"},"15",sesion,[]);
  expect(r.evento.estado).toBe("PENDIENTE_REVISION");
  expect(r.evento.es_gratuito).toBe(false);
  expect(r.evento.precio).toBeNull();
 });
 it("el editor anterior admite precio a confirmar sin marcarlo gratuito",async()=>{
  await editarEvento({...datos,es_gratuito:"false",precio:"",precio_a_confirmar:"true"},"15",sesion,[]);
  expect(repo.editar.mock.calls[0][0].data).toMatchObject({es_gratuito:false,precio:null,estado:"PENDIENTE_REVISION"});
 });
 it("un precio faltante de entrada paga identifica el campo en lugar de Bad Request",async()=>{
  await expect(editarEvento({...datos,es_gratuito:"false",precio:""},"15",sesion,[])).rejects.toMatchObject({statusCode:400,message:expect.stringContaining("precio")});
  expect(repo.editar).not.toHaveBeenCalled();
 });
 it("conserva el importe cuando la entrada es paga",async()=>{
  const r=await editarPropio({...datos,es_gratuito:"false",precio:"150",precio_a_confirmar:"false"},"15",sesion,[]);
  expect(r.evento.precio).toBe(150);
 });
 it("el endpoint anterior también vuelve a revisión",async()=>{
  await editarEvento(datos,"2",sesion,[]);
  expect(repo.editar.mock.calls[0][0].data.estado).toBe("PENDIENTE_REVISION");
 });
 it("no permite editar el evento de otro organizador",async()=>{
  repo.buscar.mockResolvedValue(null);
  await expect(editarPropio(datos,"2",sesion,[])).rejects.toMatchObject({statusCode:404});
  expect(repo.buscar.mock.calls[0][0].where.id_organizador).toBe(7);
  expect(repo.editar).not.toHaveBeenCalled();
 });
 it.each(["PENDIENTE_REVISION","CANCELADO","FINALIZADO"])("no edita un evento %s",async estado=>{
  repo.buscar.mockResolvedValue({id:2,estado});
  await expect(editarPropio(datos,"2",sesion,[])).rejects.toMatchObject({statusCode:403});
  expect(repo.editar).not.toHaveBeenCalled();
 });
 it("sigue permitiendo guardar un borrador",async()=>{
  repo.buscar.mockResolvedValue({id:2,estado:"BORRADOR",actualizado_en:fecha});
  const r=await editarPropio(datos,"2",sesion,[]);
  expect(r.evento.estado).toBe("BORRADOR");
 });
 it("valida los campos de revisión aunque el publicado intente guardar borrador",async()=>{
  await expect(editarPropio({...datos,direccion:""},"2",sesion,[])).rejects.toMatchObject({statusCode:400});
  expect(repo.editar).not.toHaveBeenCalled();
 });
 it("detecta una modificación simultánea y no pisa la moderación",async()=>{
  repo.editar.mockRejectedValue({code:"P2025"});
  await expect(editarPropio(datos,"2",sesion,[])).rejects.toMatchObject({statusCode:409});
 });
 it("el administrador puede rechazar un evento publicado con motivo",async()=>{
  repo.buscarId.mockResolvedValue({id:2,estado:"PUBLICADO"});
  await cambiarEstado({estado:"RECHAZADO",motivo_rechazo:"Corregir la información."},"2");
  expect(repo.editar.mock.calls[0][0].data).toMatchObject({estado:"RECHAZADO",motivo_rechazo:"Corregir la información."});
 });
 it("exige un motivo para rechazar",async()=>{
  await expect(cambiarEstado({estado:"RECHAZADO"},"2")).rejects.toMatchObject({statusCode:400});
  expect(repo.editar).not.toHaveBeenCalled();
 });
 it("elimina el evento y limpia sus recursos sin uso",async()=>{
  repo.eliminarDefinitivamente.mockResolvedValue(["/publicos/imagen.jpg"]);
  await eliminarAdmin("2");
  expect(repo.eliminarDefinitivamente).toHaveBeenCalledWith(2);
  expect(limpiar).toHaveBeenCalledWith({recursos:["/publicos/imagen.jpg"]});
 });
 it("devuelve 404 si el evento ya no existe",async()=>{
  repo.eliminarDefinitivamente.mockResolvedValue(null);
  await expect(eliminarAdmin("2")).rejects.toMatchObject({statusCode:404});
  expect(limpiar).not.toHaveBeenCalled();
 });
 it("rechaza identificadores inválidos sin eliminar nada",async()=>{
  await expect(eliminarAdmin("../2")).rejects.toMatchObject({statusCode:400});
  expect(repo.eliminarDefinitivamente).not.toHaveBeenCalled();
 });
});
