import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { AppError } from "../configuracion/AppError.js";

export function ipVisitante(request: Request, secret?: string, ahora = Date.now()) {
	const ip = request.headers.get("x-cl360-ip");
	const fecha = request.headers.get("x-cl360-ip-time");
	const firma = request.headers.get("x-cl360-ip-signature");
	if (
		secret &&
		secret.length >= 32 &&
		ip &&
		isIP(ip) &&
		fecha &&
		/^\d{13}$/.test(fecha) &&
		Math.abs(ahora - Number(fecha)) <= 90000 &&
		firma &&
		/^[a-f0-9]{64}$/.test(firma)
	) {
		const calculada = createHmac("sha256", secret)
			.update(`${fecha}\n${ip}\n${request.method}\n${new URL(request.url).pathname}`)
			.digest();
		if (timingSafeEqual(calculada, Buffer.from(firma, "hex"))) {
			return normalizar(ip);
		}
	}
	if (
		["x-cl360-ip", "x-cl360-ip-time", "x-cl360-ip-signature"].some((campo) =>
			request.headers.has(campo),
		)
	) {
		throw new AppError("No se pudo verificar el origen de la solicitud.", 503);
	}
	const directa = request.headers.get("cf-connecting-ip");
	if (directa && isIP(directa)) {
		return normalizar(directa);
	}
	throw new AppError("No se pudo verificar el origen de la solicitud.", 503);
}
/** Normaliza el texto para detectar las palabras configuradas sin depender de mayúsculas o acentos. */
function normalizar(ip: string) {
	return isIP(ip) === 6 ? new URL(`http://[${ip}]/`).hostname : ip;
}
