import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../src/configuracion/db.js', () => ({ conBaseDeDatos: async (_url: string, fn: () => Promise<Response>, _ca: unknown, medir: (m: object) => void) => {
    const response = await fn();
    medir({ cliente: 1, aplicacion: 2, cierre: 3 });
    return response;
} }));
const responder = vi.hoisted(() => vi.fn(async () => {
    const headers = new Headers();
    headers.append('set-cookie', 'session=prueba; HttpOnly; Path=/');
    headers.append('set-cookie', 'state=; Max-Age=0; Path=/');
    return new Response('respuesta', { status: 201, headers });
}));
vi.mock('../src/app.js', () => ({ app: { fetch: responder } }));
import worker from '../src/worker.js';
const entorno = { DATABASE_URL: 'postgresql://prueba', PROXY_IP_SECRET: 'clave-de-pruebas-compartida-123456789', RATE_LIMITER: { idFromName: (v: string) => v, get: () => ({ fetch: async () => new Response(null, { status: 204 }) }) } };
afterEach(() => responder.mockClear());
it('agrega tiempos sin alterar estado, contenido ni cookies', async () => {
    const response = await worker.fetch(new Request('https://worker.example/api/eventos'), entorno);
    expect(response.status).toBe(201);
    expect(await response.text()).toBe('respuesta');
    expect(response.headers.getSetCookie()).toEqual(['session=prueba; HttpOnly; Path=/', 'state=; Max-Age=0; Path=/']);
    expect(response.headers.get('server-timing')).toContain('prisma_create;dur=1.00');
});
it('responde 503 sin ejecutar la aplicacion cuando una firma es invalida o falta el binding', async () => {
    const request = new Request('https://worker.example/api/auth/login', { method: 'POST', headers: { 'cf-connecting-ip': '198.51.100.10', 'x-cl360-ip-signature': 'falsa' } });
    expect((await worker.fetch(request, entorno)).status).toBe(503);
    expect((await worker.fetch(new Request('https://worker.example/api/eventos'), { ...entorno, RATE_LIMITER: undefined } as unknown as typeof entorno)).status).toBe(503);
    expect(responder).not.toHaveBeenCalled();
});
