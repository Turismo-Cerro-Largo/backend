import { ipVisitante } from "./services/ip-visitante.js";
import { conLimites, type LimitesNamespace } from "./services/rate-limit.service.js";
export { RateLimiter } from "./services/rate-limiter.js";
import { app } from "./app.js";
import { conBaseDeDatos } from "./configuracion/db.js";

export default {
	fetch(
		request: Request,
		env: { PROXY_IP_SECRET?: string; RATE_LIMITER: LimitesNamespace; DATABASE_URL: string; DATABASE_CA_CERT?: string; HYPERDRIVE?: { connectionString: string } },
	) {
		const url = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
		const ca = env.HYPERDRIVE ? undefined : env.DATABASE_CA_CERT;
		if (!env.RATE_LIMITER) return new Response("Servicio no disponible", { status: 503 });
        let ip = "sin-limite";
        if (request.method === "POST" && new URL(request.url).pathname.startsWith("/api/auth/")) {
            try { ip = ipVisitante(request, env.PROXY_IP_SECRET); }
            catch { return new Response("Servicio no disponible", { status: 503 }); }
        }
        return conLimites(env.RATE_LIMITER, () => conBaseDeDatos(url, async () => app.fetch(request), ca), ip);
	},
};
