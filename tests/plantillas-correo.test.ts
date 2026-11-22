import { describe, expect, it } from 'vitest';
import { correoRecuperacion, correoVerificacion } from '../src/app/auth/plantillas-correo.js';

describe('plantillas de correo', () => {
    it('conserva los ceros del código y ofrece una alternativa de texto', () => {
        const correo = correoVerificacion('001234');
        expect(correo.html).toContain('001234');
        expect(correo.text).toContain('001234');
        expect(correo.html).toContain('15 minutos');
        expect(correo.html).not.toMatch(/<script|<iframe|<img/i);
    });
    it('rechaza código que no sea de seis dígitos', () => {
        expect(() => correoVerificacion('<script>')).toThrow();
    });
    it('conserva el token en el fragmento y escapa los atributos HTML', () => {
        const correo = correoRecuperacion('https://turismo.example/restablecer-contrasena#token=abc&otro=def');
        expect(correo.text).toContain('#token=abc&otro=def');
        expect(correo.html).toContain('#token=abc&amp;otro=def');
        expect(correo.html).toContain('20 minutos');
    });
    it('rechaza destinos activos y credenciales en la URL', () => {
        expect(() => correoRecuperacion('javascript:alert(1)')).toThrow();
        expect(() => correoRecuperacion('https://usuario:clave@turismo.example/')).toThrow();
    });
});
