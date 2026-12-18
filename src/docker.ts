import { serve } from "@hono/node-server";
import { getPath } from "hono/utils/url";
import "./configuracion/db-node.js";
import { app } from "./app.js";
import { prisma } from "./configuracion/db.js";
import { ipVisitante } from "./services/ip-visitante.js";
import { conLimites, type LimitesNamespace } from "./services/rate-limit.service.js";

const url = process.env.DATABASE_URL;
const secreto = process.env.PROXY_IP_SECRET;
if (!url || !secreto || secreto.length < 32) {
	throw new Error("Docker requiere DATABASE_URL y PROXY_IP_SECRET de al menos 32 caracteres.");
}

const limites: LimitesNamespace = {
	idFromName: (nombre) => nombre,
	get: (id) => ({
		async fetch(request) {
			const { limite, ventana } = (await request.json()) as {
				limite: number;
				ventana: number;
			};
			const filas = await prisma.$transaction(
				(tx) => tx.$queryRaw<{ clave: string }[]>`
				    INSERT INTO cl360_privado.limites AS actual (clave, intentos, vence)
				    VALUES (${id}, 1, now() + ${ventana}::integer * interval '1 millisecond')
				    ON CONFLICT (clave) DO UPDATE SET
				        intentos = CASE WHEN actual.vence <= now() THEN 1 ELSE actual.intentos + 1 END,
				        vence = CASE WHEN actual.vence <= now() THEN excluded.vence ELSE actual.vence END
				    WHERE actual.vence <= now() OR actual.intentos < ${limite}
				    RETURNING clave
				`,
				{ maxWait: 1000, timeout: 2000 },
			);
			return new Response(null, { status: filas.length ? 204 : 429 });
		},
	}),
};

setInterval(() => {
	void prisma.$executeRaw`DELETE FROM cl360_privado.limites WHERE vence < now()`
		.catch(() => console.error("No se pudieron limpiar los contadores vencidos."));
}, 60_000).unref();

serve({
	port: 4000,
	hostname: "0.0.0.0",
	fetch(request) {
		let ip = "sin-limite";
		const ruta = getPath(request);
		if (request.method === "POST" && (ruta === "/api/auth" || ruta.startsWith("/api/auth/"))) {
			try {
				if (!request.headers.has("x-cl360-ip-signature")) {
					return new Response("Servicio no disponible", { status: 503 });
				}
				ip = ipVisitante(request, secreto);
			} catch {
				return new Response("Servicio no disponible", { status: 503 });
			}
		}
		return conLimites(limites, () => app.fetch(request), ip);
	},
});
