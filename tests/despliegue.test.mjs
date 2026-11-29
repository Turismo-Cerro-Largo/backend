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
test('una comprobacion de version rechaza alias, commits viejos y despliegues distintos', async t => {
    const base = 'https://cerro-largo-360-cloud-2-123456789-baa4tscpm.vercel.app';
    const commit = 'a'.repeat(40);
    t.mock.method(globalThis, 'fetch', (url, options) => new URL(url).pathname === '/version.json'
        ? Response.json({ commit: 'b'.repeat(40), deployment: new URL(base).hostname }) : responder(url, options));
    await assert.rejects(comprobarDespliegue('https://cerrolargo360.vercel.app', undefined, commit), /inmutable/);
    await assert.rejects(comprobarDespliegue(base, undefined, 'FALTA_COMMIT_DEL_DESPLIEGUE'), /SHA completo/);
    await assert.rejects(comprobarDespliegue(base, undefined, commit), /commit desplegado/);
    t.mock.method(globalThis, 'fetch', (url, options) => new URL(url).pathname === '/version.json'
        ? Response.json({ commit, deployment: 'otra-url.vercel.app' }) : responder(url, options));
    await assert.rejects(comprobarDespliegue(base, undefined, commit), /URL inmutable/);
    t.mock.method(globalThis, 'fetch', (url, options) => new URL(url).pathname === '/version.json'
        ? Response.json({ commit, deployment: new URL(base).hostname }) : responder(url, options));
    await comprobarDespliegue(base, undefined, commit);
});
