import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { ipVisitante } from "../src/services/ip-visitante.js";
import { admitirIntento, conLimites } from "../src/services/rate-limit.service.js";
import { limitarAuthPorIP } from "../src/middleware/RateLimit.js";
import proxy from "../../mapa-cloud-2/middleware.ts";

const secret = "clave-compartida-de-pruebas-no-produccion";
afterEach(() => vi.unstubAllEnvs());
function namespace() {
    const cuentas = new Map<string, number>();
    return { idFromName: (id: string) => id, get: (id: unknown) => ({ fetch: async (r: Request) => {
        const { limite } = await r.json() as { limite: number };
        const n = cuentas.get(String(id)) || 0;
        if (n >= limite) return new Response(null, { status: 429 });
        cuentas.set(String(id), n + 1);
        return new Response(null, { status: 204 });
    } }) };
}
function firmada(ip: string, tiempo: number, firmaValida = true) {
    const firma = createHmac("sha256", secret).update(`${tiempo}\n${ip}\nPOST\n/api/auth/login`).digest("hex");
    return new Request("https://worker.example/api/auth/login", { method: "POST", headers: {
        "x-cl360-ip": ip, "x-cl360-ip-time": String(tiempo), "x-cl360-ip-signature": firmaValida ? firma : "0".repeat(64),
        "cf-connecting-ip": "198.51.100.10", "x-forwarded-for": "1.1.1.1",
    } });
}

describe("IP y cuenta", () => {
    it("acepta la IP firmada y rechaza firmas falsas o vencidas", () => {
        const ahora = Date.now();
        expect(ipVisitante(firmada("203.0.113.1", ahora), secret, ahora)).toBe("203.0.113.1");
        expect(ipVisitante(firmada("203.0.113.1", ahora, false), secret, ahora)).toBe("198.51.100.10");
        expect(ipVisitante(firmada("203.0.113.1", ahora - 100000), secret, ahora)).toBe("198.51.100.10");
    });
    it("sobrescribe cabeceras del visitante en Vercel y firma para el Worker", async () => {
        vi.stubEnv("PROXY_IP_SECRET", secret);
        const respuesta = await proxy(new Request("https://front.example/api/auth/login", { method: "POST", headers: {
            "x-real-ip": "203.0.113.2", "x-cl360-ip": "1.1.1.1", "x-cl360-ip-signature": "falsa",
        } }));
        const headers = new Headers({ "cf-connecting-ip": "198.51.100.10" });
        for (const campo of ["x-cl360-ip", "x-cl360-ip-time", "x-cl360-ip-signature"])
            headers.set(campo, respuesta.headers.get("x-middleware-request-" + campo)!);
        expect(ipVisitante(new Request("https://worker.example/api/auth/login", { method: "POST", headers }), secret)).toBe("203.0.113.2");
        expect(respuesta.headers.get("x-cl360-ip-signature")).toBeNull();
    });
    it("normaliza dos representaciones de IPv6 al mismo identificador", () => {
        const ahora = Date.now();
        expect(ipVisitante(firmada("2001:db8::1", ahora), secret, ahora)).toBe(ipVisitante(firmada("2001:0db8:0:0:0:0:0:1", ahora), secret, ahora));
    });
    it("limita la misma IP aunque cambien de cuenta y no afecta a otra IP", async () => {
        const ns = namespace();
        const app = new Hono();
        app.use("/api/auth/*", limitarAuthPorIP);
        app.post("/api/auth/login", c => c.json({ ok: true }));
        for (let i = 0; i < 60; i++) expect((await conLimites(ns, () => app.request("/api/auth/login", { method: "POST" }), "ip-a")).status).toBe(200);
        expect((await conLimites(ns, () => app.request("/api/auth/login", { method: "POST" }), "ip-a")).status).toBe(429);
        expect((await conLimites(ns, () => app.request("/api/auth/login", { method: "POST" }), "ip-b")).status).toBe(200);
    });
    it("cambiar de IP no reinicia el límite de la cuenta", async () => {
        const ns = namespace();
        for (let i = 0; i < 20; i++) expect(await conLimites(ns, () => admitirIntento("login:cuenta@example.com", 20), `ip-${i}`)).toBe(true);
        expect(await conLimites(ns, () => admitirIntento("login:cuenta@example.com", 20), "ip-nueva")).toBe(false);
        expect(await conLimites(ns, () => admitirIntento("login:otra@example.com", 20), "ip-nueva")).toBe(true);
    });
});
