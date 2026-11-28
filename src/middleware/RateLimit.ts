import { createMiddleware } from "hono/factory";
import { admitirIntento, ipCliente } from "../services/rate-limit.service.js";

const limites: Record<string, number> = {
    "/api/auth/login": 60,
    "/api/auth/register": 10,
    "/api/auth/register-organizador": 10,
    "/api/auth/recuperacion/solicitar": 10,
    "/api/auth/recuperacion/confirmar": 30,
    "/api/auth/verificacion/confirmar": 30,
    "/api/auth/verificacion/reenviar": 10,
};
export const limitarAuthPorIP = createMiddleware(async (c, next) => {
    const ruta = c.req.path.replace(/\/+$/, "");
    const limite = c.req.method === "POST" ? limites[ruta] : undefined;
    if (limite && !(await admitirIntento(`ip:${ruta}:${ipCliente()}`, limite))) {
        return c.json({ message: "Demasiados intentos desde esta conexión. Esperá unos minutos." }, 429);
    }
    await next();
});
