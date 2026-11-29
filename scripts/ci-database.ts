import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { serve } from '@hono/node-server';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/configuracion/generated/prisma-node/client.js';
import { configurarBaseLocal, prisma } from '../src/configuracion/db.js';

const url = process.env.DATABASE_URL || '';
const destino = new URL(url);
assert.equal(process.env.NODE_ENV, 'test');
assert.ok(['127.0.0.1', 'localhost'].includes(destino.hostname));
assert.equal(destino.pathname, '/cerrolargo_ci');
const { app } = await import('../src/app.js');
const { comprobarBase } = await import('../src/app/health/health.repository.js');
const cliente = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 2 }) });
configurarBaseLocal(() => cliente);
try {
await (async () => {
    await comprobarBase();
    const migraciones = await prisma.$queryRaw<Array<{ migration_name: string }>>`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    const esperadas = (await readdir('prisma/migrations-postgres', { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort();
    assert.deepEqual(migraciones.map(m => m.migration_name).sort(), esperadas);
    assert.equal(await prisma.usuario.count(), 0);
    assert.equal(await prisma.evento.count(), 0);
    await prisma.evento.findFirst({ select: { slug: true, redes_sociales: true } });
    await prisma.sesion.findFirst();
    const rollback = new Error('rollback de prueba');
    await assert.rejects(prisma.$transaction(async tx => {
        const categoria = await tx.categoria.create({ data: { nombre: `CI ${randomUUID()}` } });
        assert.equal((await tx.categoria.findUniqueOrThrow({ where: { id: categoria.id } })).nombre, categoria.nombre);
        throw rollback;
    }), error => error === rollback);
    assert.equal(await prisma.categoria.count(), 0);
})();
const server = serve({ hostname: '127.0.0.1', port: 0, fetch: request => app.fetch(request) });
try {
    if (!server.listening) await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    for (const [path, status] of [['/api/eventos', 200], ['/api/auth/check', 401], ['/api/healt', 401]] as const) {
        const response = await fetch(`http://127.0.0.1:${address.port}${path}`);
        assert.equal(response.status, status, path);
        await response.arrayBuffer();
    }
    console.log('Migraciones completas, escritura con rollback y API HTTP verificadas.');
} finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
} finally {
    await cliente.$disconnect();
}
