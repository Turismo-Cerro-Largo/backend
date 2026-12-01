import { Hono } from "hono";
import { AppRouter } from "./app/app-router.js";
import { Configuracion } from "./configuracion/configuracion.js";
import { registrarDocumentacion } from "./documentacion/documentacion.js";

const app = new Hono();

// El orden importa: la seguridad y los errores se aplican también a las rutas.
Configuracion(app);

app.route("/", AppRouter);
registrarDocumentacion(app);

export { app };
