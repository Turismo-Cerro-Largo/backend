import { describe, expect, it, vi } from "vitest";
import { RateLimiter } from "../src/services/rate-limiter.js";
import { admitirIntento, conLimites } from "../src/services/rate-limit.service.js";

type Contador = { n: number; hasta: number };
function almacen() {
    let valor: Contador | undefined;
    let cola = Promise.resolve();
    const tx = {
        get: async <T>() => valor ? { ...valor } as T : undefined,
        put: async (_k: string, v: Contador) => { valor = { ...v }; },
        delete: async () => { valor = undefined; return true; },
        setAlarm: vi.fn(async (_fecha: number) => {}),
    };
    return { ...tx, transaction: <T>(fn: (t: typeof tx) => Promise<T>) => {
        const resultado = cola.then(() => fn(tx));
        cola = resultado.then(() => undefined, () => undefined);
        return resultado;
    } };
}
const peticion = (limite = 2, ventana = 1000) => new Request("https://limites/consumir", {
    method: "POST", body: JSON.stringify({ limite, ventana }),
});

describe("Contador persistente", () => {
    it("no permite superar el cupo con solicitudes concurrentes", async () => {
        const objeto = new RateLimiter({ storage: almacen() });
        const respuestas = await Promise.all(Array.from({ length: 15 }, () => objeto.fetch(peticion(3))));
        expect(respuestas.filter(r => r.status === 204)).toHaveLength(3);
        expect(respuestas.filter(r => r.status === 429)).toHaveLength(12);
        expect(respuestas.find(r => r.status === 429)?.headers.get("Retry-After")).toBe("1");
    });
    it("conserva el contador al reconstruir el objeto", async () => {
        const storage = almacen();
        await new RateLimiter({ storage }).fetch(peticion(1));
        expect((await new RateLimiter({ storage }).fetch(peticion(1))).status).toBe(429);
    });
    it("renueva el cupo al vencer y limpia con la alarma", async () => {
        const reloj = vi.spyOn(Date, "now").mockReturnValue(1000);
        try {
            const storage = almacen();
            const objeto = new RateLimiter({ storage });
            await objeto.fetch(peticion(1));
            await objeto.alarm();
            expect((await objeto.fetch(peticion(1))).status).toBe(429);
            reloj.mockReturnValue(2001);
            await objeto.alarm();
            expect((await objeto.fetch(peticion(1))).status).toBe(204);
        } finally { reloj.mockRestore(); }
    });
    it("rechaza parámetros inválidos", async () => {
        expect((await new RateLimiter({ storage: almacen() }).fetch(peticion(0))).status).toBe(400);
    });
    it("usa identificadores hasheados distintos para cada cuenta", async () => {
        const nombres: string[] = [];
        const objetos = new Map<string, RateLimiter>();
        const namespace = {
            idFromName: (nombre: string) => { nombres.push(nombre); return nombre; },
            get: (id: unknown) => {
                const key = String(id);
                if (!objetos.has(key)) objetos.set(key, new RateLimiter({ storage: almacen() }));
                return objetos.get(key)!;
            },
        };
        await conLimites(namespace, async () => {
            expect(await admitirIntento("cuenta-a", 1, 1000)).toBe(true);
            expect(await admitirIntento("cuenta-a", 1, 1000)).toBe(false);
            expect(await admitirIntento("cuenta-b", 1, 1000)).toBe(true);
        });
        expect(nombres.every(n => /^[a-f0-9]{64}$/.test(n))).toBe(true);
        expect(nombres[0]).toBe(nombres[1]);
        expect(nombres[0]).not.toBe(nombres[2]);
    });
    it("un fallo del servicio no permite omitir el límite", async () => {
        await expect(conLimites({ idFromName: () => "id", get: () => ({ fetch: async () => { throw Error(); } }) },
            () => admitirIntento("cuenta", 1))).rejects.toMatchObject({ statusCode: 503 });
    });
});
