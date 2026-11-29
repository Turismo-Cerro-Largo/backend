import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

export async function comprobarDespliegue(base, origin = 'https://cerrolargo360.vercel.app') {
    const url = new URL(base);
    assert.ok(url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash);
    assert.ok(url.hostname === 'cerrolargo360.vercel.app' || /^cerro-largo-360-cloud-2(?:-[a-z0-9-]+)?\.vercel\.app$/.test(url.hostname));
    async function pedir(path, status, options = {}) {
        const response = await fetch(new URL(path, url), { ...options, redirect: 'manual', signal: AbortSignal.timeout(20000) });
        const body = await response.text();
        assert.equal(response.status, status, `${path}: esperaba ${status}, recibió ${response.status}`);
        return { response, body };
    }
    await pedir('/', 200);
    const catalogo = await pedir('/api/eventos', 200);
    assert.ok(JSON.parse(catalogo.body));
    await pedir('/api/auth/check', 401);
    await pedir('/api/healt', 401);
    const oauth = await pedir('/api/auth/google', 302);
    assert.equal(new URL(oauth.response.headers.get('location')).hostname, 'accounts.google.com');
    assert.ok(oauth.response.headers.getSetCookie().some(c => c.startsWith('state=') && /httponly/i.test(c)));
    for (const path of ['/api/auth/login', '/api/auth/register', '/api/auth/register-organizador']) {
        const body = new FormData();
        body.set('email', 'smoke-despliegue@example.invalid');
        body.set('password', 'NoEsUnaCuenta123');
        body.set('turnstileToken', 'smoke-invalido');
        if (path.endsWith('register-organizador')) {
            body.set('aceptaTerminos', 'si');
            body.set('aceptaPrivacidad', 'si');
            body.set('versionDocumentos', process.env.SMOKE_VERSION_DOCUMENTOS || '2026-10-28-v1');
        }
        const resultado = await pedir(path, 400, {
            method: 'POST', headers: { origin }, body
        });
        assert.equal(JSON.parse(resultado.body).code, 'TURNSTILE_INVALID', `${path}: no alcanzó la verificación de CAPTCHA`);
    }
    console.log(`Despliegue verificado: ${url.origin}; catálogo, sesión, health privado, OAuth y tres POST firmados.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    await comprobarDespliegue(process.env.SMOKE_FRONTEND_URL || 'https://cerrolargo360.vercel.app');
}
