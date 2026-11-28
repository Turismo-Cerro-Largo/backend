type Contador = { n: number; hasta: number };
type Transaccion = {
    get<T>(clave: string): Promise<T | undefined>;
    put(clave: string, valor: Contador): Promise<void>;
    delete(clave: string): Promise<boolean>;
    setAlarm(fecha: number): Promise<void>;
};
type Almacen = Transaccion & { transaction<T>(fn: (tx: Transaccion) => Promise<T>): Promise<T> };

export class RateLimiter {
    constructor(private ctx: { storage: Almacen }) {}

    async fetch(request: Request) {
        if (request.method !== "POST") return new Response(null, { status: 405 });
        const datos = await request.json().catch(() => null) as { limite?: number; ventana?: number } | null;
        const limite = datos?.limite;
        const ventana = datos?.ventana;
        if (!Number.isSafeInteger(limite) || limite! < 1 || limite! > 10000 ||
            !Number.isSafeInteger(ventana) || ventana! < 1000 || ventana! > 86400000)
            return new Response(null, { status: 400 });
        const resultado = await this.ctx.storage.transaction(async tx => {
            const ahora = Date.now();
            const anterior = await tx.get<Contador>("contador");
            const contador = anterior && anterior.hasta > ahora ? anterior : { n: 0, hasta: ahora + ventana! };
            if (contador.n >= limite!) return { permitido: false, espera: Math.ceil((contador.hasta - ahora) / 1000) };
            contador.n++;
            await tx.put("contador", contador);
            await tx.setAlarm(contador.hasta);
            return { permitido: true, espera: 0 };
        });
        return new Response(null, {
            status: resultado.permitido ? 204 : 429,
            headers: resultado.permitido ? {} : { "Retry-After": String(resultado.espera) },
        });
    }

    async alarm() {
        await this.ctx.storage.transaction(async tx => {
            const contador = await tx.get<Contador>("contador");
            if (!contador) return;
            if (contador.hasta <= Date.now()) await tx.delete("contador");
            else await tx.setAlarm(contador.hasta);
        });
    }
}
