import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comprobarDespliegue } from '../scripts/comprobar-despliegue.mjs';

function responder(url, options = {}, fallo = '') {
    const path = new URL(url).pathname;
    if (path === fallo) return new Response('Servicio no disponible', { status: 503 });
    if (path === '/api/auth/google') return new Response(null, { status: 302, headers: { location: 'https://accounts.google.com/o/oauth2/v2/auth', 'set-cookie': 'state=prueba; Path=/; HttpOnly; Secure' } });
    if (options.method === 'POST') {
        assert.ok(options.body instanceof FormData);
        assert.equal(options.body.get('turnstileToken'), 'smoke-invalido');
        if (path.endsWith('register-organizador')) assert.equal(options.body.get('aceptaTerminos'), 'si');
        return Response.json({ code: 'TURNSTILE_INVALID' }, { status: 400 });
    }
    return Response.json({}, { status: ['/api/auth/check', '/api/healt'].includes(path) ? 401 : 200 });
}
test('el control completa el recorrido y falla ante un secreto o binding mal configurado', async t => {
    t.mock.method(globalThis, 'fetch', responder);
    await comprobarDespliegue('https://cerrolargo360.vercel.app');
    for (const fallo of ['/api/auth/login', '/api/auth/register', '/api/auth/register-organizador', '/api/eventos']) {
        t.mock.method(globalThis, 'fetch', (url, options) => responder(url, options, fallo));
        await assert.rejects(comprobarDespliegue('https://cerrolargo360.vercel.app'), /503/);
    }
});
test('rechaza destinos fuera de los despliegues del proyecto', async () => {
    await assert.rejects(comprobarDespliegue('http://127.0.0.1'));
    await assert.rejects(comprobarDespliegue('https://otro-proyecto.vercel.app'));
});
