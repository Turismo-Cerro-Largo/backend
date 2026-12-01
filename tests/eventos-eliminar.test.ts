import { beforeEach, expect, it, vi } from "vitest";
const tx = vi.hoisted(() => ({evento:{findUnique:vi.fn(),delete:vi.fn()},recurso:{findMany:vi.fn()}}));
const transaction = vi.hoisted(() => vi.fn());
vi.mock("../src/configuracion/db.js",()=>({prisma:{$transaction:transaction}}));
import { eliminarDefinitivamente } from "../src/app/eventos/eventos.repository.js";
beforeEach(()=>{vi.clearAllMocks();transaction.mockImplementation(async fn=>fn(tx));});
it("elimina en transacción y conserva archivos compartidos",async()=>{
 tx.evento.findUnique.mockResolvedValue({recursos:[{uri:"/publicos/propia.jpg"},{uri:"/publicos/compartida.jpg"}]});
 tx.recurso.findMany.mockResolvedValue([{uri:"/publicos/compartida.jpg"}]);
 expect(await eliminarDefinitivamente(2)).toEqual(["/publicos/propia.jpg"]);
 expect(tx.evento.delete).toHaveBeenCalledWith({where:{id:2}});
 expect(transaction).toHaveBeenCalledOnce();
});
it("no intenta eliminar un evento inexistente",async()=>{
 tx.evento.findUnique.mockResolvedValue(null);
 expect(await eliminarDefinitivamente(999)).toBeNull();
 expect(tx.evento.delete).not.toHaveBeenCalled();
});
