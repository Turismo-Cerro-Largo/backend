import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const frontend = 'https://cerrolargo360.vercel.app';
const worker = 'https://cerro-largo-api-cloud-2.baa4ts.workers.dev';
const cookie = `session=${randomBytes(32).toString('base64url')}`;
const resultados = [];
function resumen(valores) {
    if (!valores.length) return null;
    const ordenados = [...valores].sort((a, b) => a - b);
    return { muestras: valores.length, p50_ms: +ordenados[Math.ceil(ordenados.length * .5) - 1].toFixed(2), p95_ms: +ordenados[Math.ceil(ordenados.length * .95) - 1].toFixed(2), max_ms: +ordenados.at(-1).toFixed(2) };
}
for (const [base, casos] of [[frontend, [['/api/eventos', 200, false], ['/api/auth/check', 401, true], ['/eventos', 200, true]]], [worker, [['/api/eventos', 200, false], ['/api/auth/check', 401, true]]]]) {
    for (const [ruta, estado, sesion] of casos) {
        for (const concurrencia of [1, 4]) {
            const mediciones = [];
            let siguiente = 0;
            await Promise.all(Array.from({ length: concurrencia }, async () => {
                while (siguiente++ < 8) {
                    const url = new URL(ruta, base);
                    url.searchParams.set('_medicion', randomBytes(6).toString('hex'));
                    const inicio = performance.now();
                    const response = await fetch(url, { headers: sesion ? { cookie } : {}, redirect: 'manual', signal: AbortSignal.timeout(15000) });
                    await response.arrayBuffer();
                    assert.equal(response.status, estado, ruta);
                    const tiempos = Object.fromEntries([...((response.headers.get('server-timing') || '').matchAll(/([a-z_]+);dur=([\d.]+)/g))].map(m => [m[1], Number(m[2])]));
                    mediciones.push({ total: performance.now() - inicio, ...tiempos });
                }
            }));
            const fila = { origen: base, ruta, concurrencia, total: resumen(mediciones.map(m => m.total)), prisma_create: resumen(mediciones.flatMap(m => m.prisma_create === undefined ? [] : [m.prisma_create])), application: resumen(mediciones.flatMap(m => m.application === undefined ? [] : [m.application])), prisma_close: resumen(mediciones.flatMap(m => m.prisma_close === undefined ? [] : [m.prisma_close])) };
            resultados.push(fila);
            console.log(JSON.stringify(fila));
        }
    }
}
const informe = { fecha: new Date().toISOString(), solicitudes: 80, sesion: 'ID sintetico inexistente; no se usa ninguna cuenta real', nota: 'Medicion exploratoria desde una sola ubicacion, 8 muestras por caso. Application incluye consultas, conexion y logica de negocio; no equivale a tiempo SQL aislado. Los tiempos del Worker no incluyen el proxy ni el viaje del cliente.', resultados };
await writeFile(process.env.BENCH_OUTPUT || 'medicion-produccion.json', JSON.stringify(informe, null, 2));
