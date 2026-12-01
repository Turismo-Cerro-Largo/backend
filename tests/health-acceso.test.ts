import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { AppError, UnauthorizedError } from "../src/configuracion/AppError.js";

vi.mock("../src/configuracion/env.js", () => ({ env: { NODE_ENV: "test" } }));
vi.mock("../src/app/organizadores/organizadores.repository.js", () => ({}));
vi.mock("../src/app/sesiones/sesiones.service.js", () => ({
    leer: vi.fn(async (id?: string) => {
        if (!["admin", "turista", "organizador"].includes(id || "")) throw new UnauthorizedError();
        return { id: "1", tipo: id === "organizador" ? "organizador" : "usuario",
            rol: id === "admin" ? "ADMINISTRADOR" : id === "turista" ? "TURISTA" : "ORGANIZADOR" };
    }),
}));
const salud = vi.hoisted(() => vi.fn(async () => ({ database: "ok", latencia_ms: 1 })));
vi.mock("../src/app/health/health.service.js", () => ({ comprobarSalud: salud }));
import { HealthRoute } from "../src/app/health/health.controller.js";
const app = new Hono();
app.onError((e, c) => c.json({ message: e.message }, e instanceof AppError ? e.statusCode as 401 | 403 : 500));
app.route("/api/healt", HealthRoute);

describe("Health privado", () => {
    it.each([undefined, "invalida", "turista", "organizador"])("rechaza %s sin consultar la base", async id => {
        salud.mockClear();
        const r = await app.request("/api/healt", { headers: id ? { cookie: `session=${id}` } : {} });
        expect(r.status).toBe(!id || id === "invalida" ? 401 : 403);
        expect(salud).not.toHaveBeenCalled();
    });
    it("admite al administrador con su sesión y evita caché", async () => {
        const r = await app.request("/api/healt", { headers: { cookie: "session=admin" } });
        expect(r.status).toBe(200);
        expect(await r.json()).toEqual({ api: "ok", database: "ok", latencia_ms: 1 });
        expect(r.headers.get("Cache-Control")).toContain("no-store");
    });
});
