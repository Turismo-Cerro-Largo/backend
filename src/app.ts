import { Hono } from "hono";
import { AppRouter } from "./app/app-router.js";
import { Configuracion } from "./configuracion/configuracion.js";

const app = new Hono();

// El orden importa: la seguridad y los errores se aplican tambien a las rutas.
Configuracion(app);

app.route("/", AppRouter);

export { app };
