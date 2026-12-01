import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { AppError } from "../configuracion/AppError.js";

export type LimitesNamespace = {
	idFromName(nombre: string): unknown;
	get(id: unknown): { fetch(request: Request): Promise<Response> };
};
const contexto = new AsyncLocalStorage<{ namespace: LimitesNamespace; ip: string }>();
const locales = new Map<string, { n: number; hasta: number }>();
export const conLimites = <T>(namespace: LimitesNamespace, fn: () => T, ip = "local") => {
	return contexto.run({ namespace, ip }, fn);
};
export const ipCliente = () => {
	return contexto.getStore()?.ip ?? "local";
};

/** Consume un intento dentro de una ventana de tiempo. Devuelve false cuando se alcanza el límite. */
export async function admitirIntento(clave: string, limite: number, ventana = 15 * 60 * 1000) {
	const nombre = createHash("sha256").update(clave).digest("hex");
	const namespace = contexto.getStore()?.namespace;
	if (namespace) {
		try {
			const respuesta = await namespace.get(namespace.idFromName(nombre)).fetch(
				new Request("https://limites/consumir", {
					method: "POST",
					body: JSON.stringify({ limite, ventana }),
					signal: AbortSignal.timeout(3000),
				}),
			);
			if (respuesta.status === 429) {
				return false;
			}
			if (respuesta.status !== 204) {
				throw new Error("Respuesta de límite inválida");
			}
			return true;
		} catch {
			throw new AppError("El control de intentos no está disponible. Intentá más tarde.", 503);
		}
	}
	const ahora = Date.now();
	for (const [id, entrada] of locales)
		if (entrada.hasta <= ahora) {
			locales.delete(id);
		}
	const entrada = locales.get(nombre);
	if (entrada) {
		if (entrada.n >= limite) {
			return false;
		}
		entrada.n++;
		return true;
	}
	if (locales.size >= 10000) {
		return false;
	}
	locales.set(nombre, { n: 1, hasta: ahora + ventana });
	return true;
}
