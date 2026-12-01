import { ipVisitante } from "./services/ip-visitante.js";
import { conLimites, type LimitesNamespace } from "./services/rate-limit.service.js";
export { RateLimiter } from "./services/rate-limiter.js";
import { app } from "./app.js";
import { conBaseDeDatos } from "./configuracion/db.js";

export default {
	fetch(
		request: Request,
		env: {
			PROXY_IP_SECRET?: string;
			RATE_LIMITER: LimitesNamespace;
			DATABASE_URL: string;
			DATABASE_CA_CERT?: string;
			HYPERDRIVE?: { connectionString: string };
		},
	) {
		const url = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
		const ca = env.HYPERDRIVE ? undefined : env.DATABASE_CA_CERT;
		if (!env.RATE_LIMITER) {
			return new Response("Servicio no disponible", { status: 503 });
		}
		let ip = "sin-limite";
		if (request.method === "POST" && new URL(request.url).pathname.startsWith("/api/auth/")) {
			try {
				ip = ipVisitante(request, env.PROXY_IP_SECRET);
			} catch {
				return new Response("Servicio no disponible", { status: 503 });
			}
		}
		return conLimites(
			env.RATE_LIMITER,
			async () => {
				let tiempos: { cliente: number; aplicacion: number; cierre: number } | undefined;
				const response = await conBaseDeDatos(
					url,
					async () => app.fetch(request),
					ca,
					(medicion) => {
						tiempos = medicion;
					},
				);
				const headers = new Headers(response.headers);
				if (tiempos) {
					headers.append(
						"server-timing",
						`prisma_create;dur=${tiempos.cliente.toFixed(2)}, application;dur=${tiempos.aplicacion.toFixed(2)}, prisma_close;dur=${tiempos.cierre.toFixed(2)}`,
					);
				}
				return new Response(response.body, {
					status: response.status,
					statusText: response.statusText,
					headers,
				});
			},
			ip,
		);
	},
};
