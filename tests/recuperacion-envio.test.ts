import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ usuario: vi.fn(), organizador: vi.fn(), crear: vi.fn(), actualizar: vi.fn(), enviar: vi.fn() }));
vi.mock('../src/app/usuarios/usuarios.repository.js', () => ({ findUnique: mocks.usuario }));
vi.mock('../src/app/organizadores/organizadores.repository.js', () => ({ findUnique: mocks.organizador }));
vi.mock('../src/app/auth/recuperacion.datos.repository.js', () => ({ create: mocks.crear, update: mocks.actualizar }));
vi.mock('../src/app/auth/recuperacion.repository.js', () => ({}));
vi.mock('../src/app/auth/correo.js', () => ({ correoConfigurado: () => true, origenRecuperacion: () => 'https://example.com', enviarRecuperacion: mocks.enviar }));

import { solicitar } from '../src/app/auth/recuperacion.service.js';

beforeEach(() => {
    vi.resetAllMocks();
    mocks.usuario.mockResolvedValue({ id: 1, passhash: 'hash', estado_acceso: 'ACTIVO' });
    mocks.organizador.mockResolvedValue(null);
    mocks.crear.mockResolvedValue({ id: 1 });
});

it('espera la entrega antes de terminar la solicitud', async () => {
    let completar!: () => void;
    const entrega = new Promise<void>(resolve => { completar = resolve; });
    mocks.enviar.mockReturnValue(entrega);
    let termino = false;
    const solicitud = solicitar({ email: 'espera@gmail.com', turnstileToken: 'prueba' }).then(resultado => { termino = true; return resultado; });
    await vi.waitFor(() => expect(mocks.enviar).toHaveBeenCalledOnce());
    expect(termino).toBe(false);
    completar();
    expect((await solicitud).status).toBe(202);
    expect(mocks.actualizar).not.toHaveBeenCalled();
});

it('invalida el token si falla el correo sin revelar la cuenta', async () => {
    const registro = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.enviar.mockRejectedValue(new Error('SMTP'));
    const resultado = await solicitar({ email: 'fallo@gmail.com', turnstileToken: 'prueba' });
    expect(resultado.status).toBe(202);
    expect(mocks.actualizar).toHaveBeenCalledWith({ where: { id: 1 }, data: { usado: true } });
    expect(resultado.datos.message).not.toContain('SMTP');
    registro.mockRestore();
});
