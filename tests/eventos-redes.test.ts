import { describe, expect, it } from "vitest";
import { enlaceRedSocial, redesSocialesSchema } from "../src/app/eventos/eventos-redes.js";
import { formulario } from "../src/app/eventos/eventos.organizador.schema.js";
import { eventos_formulario_scheme } from "../src/app/eventos/eventos.scheme.js";

const base = { titulo: "Evento de prueba", descripcion: "Descripción suficiente", inicio: "2030-01-01T18:00:00Z", id_categoria: "1", es_gratuito: "true", accion: "borrador" };
describe("Redes sociales de eventos", () => {
    it.each([
        ["INSTAGRAM", "https://instagram.com/cerrolargo360/?igsh=algo", "https://www.instagram.com/cerrolargo360/"],
        ["FACEBOOK", "https://m.facebook.com/profile.php?id=123&utm_source=x", "https://www.facebook.com/profile.php?id=123"],
        ["SNAPCHAT", "https://snapchat.com/add/cuenta", "https://www.snapchat.com/add/cuenta"],
        ["WHATSAPP", "https://api.whatsapp.com/send?phone=59899123456", "https://wa.me/59899123456"],
        ["CANAL_WHATSAPP", "https://whatsapp.com/channel/0029codigo", "https://www.whatsapp.com/channel/0029codigo"],
    ])("normaliza %s a su destino", (tipo, url, esperado) => expect(enlaceRedSocial(tipo, url)).toBe(esperado));
    it.each([
        ["INSTAGRAM", "javascript:alert(1)"], ["INSTAGRAM", "http://instagram.com/cuenta"],
        ["INSTAGRAM", "https://instagram.com.ejemplo.com/cuenta"], ["INSTAGRAM", "https://instagram.com@evil.example/cuenta"],
        ["FACEBOOK", "https://www.facebook.com/l.php?u=https://evil.example"],
        ["SNAPCHAT", "https://instagram.com/cuenta"], ["WHATSAPP", "https://wa.me/no-es-un-telefono"],
        ["CANAL_WHATSAPP", "https://wa.me/59899123456"], ["INSTAGRAM", "https://www.instagram.com:444/cuenta"],
    ])("rechaza enlace inválido para %s", (tipo, url) => expect(enlaceRedSocial(tipo, url)).toBeNull());
    it("permite varias cuentas de una misma red en ambos formularios", () => {
        const redes = [{ tipo: "INSTAGRAM", nombre: "Cuenta uno", url: "https://instagram.com/uno/" }, { tipo: "INSTAGRAM", nombre: "Cuenta dos", url: "https://instagram.com/dos/" }];
        for (const schema of [formulario, eventos_formulario_scheme]) {
            const datos = schema.parse({ ...base, redes_sociales: JSON.stringify(redes) });
            expect(datos.redes_sociales).toHaveLength(2);
            expect(datos.redes_sociales?.[1].nombre).toBe("Cuenta dos");
        }
    });
    it("no borra enlaces si un cliente anterior omite el campo", () => expect(formulario.parse(base).redes_sociales).toBeUndefined());
    it("permite borrar todos enviando una lista vacía", () => expect(redesSocialesSchema.parse("[]")).toEqual([]));
    it("rechaza JSON inválido, cantidades excesivas y tipos desconocidos", () => {
        expect(redesSocialesSchema.safeParse("no es json").success).toBe(false);
        expect(redesSocialesSchema.safeParse(JSON.stringify(Array.from({ length: 11 }, () => ({ tipo: "INSTAGRAM", url: "https://instagram.com/cuenta" })))).success).toBe(false);
        expect(redesSocialesSchema.safeParse([{ tipo: "OTRA", url: "https://evil.example" }]).success).toBe(false);
    });
});
