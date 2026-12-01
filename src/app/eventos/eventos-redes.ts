import { z } from "zod";

export const tiposRedSocial = [
	"INSTAGRAM",
	"FACEBOOK",
	"SNAPCHAT",
	"WHATSAPP",
	"CANAL_WHATSAPP",
] as const;

/**
 * Acepta solo enlaces HTTPS de las redes permitidas y normaliza el destino sin
 * credenciales ni protocolos ejecutables.
 */
export function enlaceRedSocial(tipo: string, valor: string): string | null {
	try {
		const url = new URL(valor);
		if (url.protocol !== "https:" || url.username || url.password || url.port) {
			return null;
		}
		const host = url.hostname.toLowerCase();
		const ruta = url.pathname.replace(/\/+$/, "");
		url.hash = "";
		if (
			tipo === "INSTAGRAM" &&
			["instagram.com", "www.instagram.com"].includes(host) &&
			/^\/[A-Za-z0-9_.\/-]+$/.test(ruta)
		) {
			url.hostname = "www.instagram.com";
			url.search = "";
		} else if (
			tipo === "FACEBOOK" &&
			["facebook.com", "www.facebook.com", "m.facebook.com"].includes(host) &&
			ruta &&
			!/^\/(?:l\.php|flx|login|dialog|sharer)/i.test(ruta)
		) {
			const id = ruta === "/profile.php" ? url.searchParams.get("id") : null;
			if (ruta === "/profile.php" && (!id || !/^\d+$/.test(id))) {
				return null;
			}
			url.hostname = "www.facebook.com";
			url.search = "";
			if (id) {
				url.searchParams.set("id", id);
			}
		} else if (
			tipo === "SNAPCHAT" &&
			["snapchat.com", "www.snapchat.com"].includes(host) &&
			/^\/add\/[A-Za-z0-9_.-]+$/.test(ruta)
		) {
			url.hostname = "www.snapchat.com";
			url.search = "";
		} else if (
			tipo === "WHATSAPP" &&
			((host === "wa.me" && /^\/(?:\d{7,15}|message\/[A-Za-z0-9]+)$/.test(ruta)) ||
				(host === "api.whatsapp.com" &&
					ruta === "/send" &&
					/^\d{7,15}$/.test(url.searchParams.get("phone") || "")))
		) {
			const telefono = host === "api.whatsapp.com" ? url.searchParams.get("phone")! : null;
			const texto = url.searchParams.get("text");
			url.hostname = "wa.me";
			if (telefono) {
				url.pathname = "/" + telefono;
			}
			url.search = "";
			if (texto) {
				url.searchParams.set("text", texto);
			}
		} else if (
			tipo === "CANAL_WHATSAPP" &&
			["whatsapp.com", "www.whatsapp.com"].includes(host) &&
			/^\/channel\/[A-Za-z0-9_-]+$/.test(ruta)
		) {
			url.hostname = "www.whatsapp.com";
			url.search = "";
		} else {
			return null;
		}
		return url.href;
	} catch {
		return null;
	}
}

const redSocial = z
	.object({
		tipo: z.enum(tiposRedSocial),
		nombre: z.string().trim().max(80).default(""),
		url: z.string().trim().max(500),
	})
	.transform((red, ctx) => {
		const url = enlaceRedSocial(red.tipo, red.url);
		if (!url) {
			ctx.addIssue({
				code: "custom",
				message: "El enlace no corresponde a la red social seleccionada.",
				path: ["url"],
			});
			return z.NEVER;
		}
		return { ...red, url };
	});

export const redesSocialesSchema = z.preprocess((valor) => {
	if (typeof valor !== "string") {
		return valor;
	}
	try {
		return JSON.parse(valor);
	} catch {
		return valor;
	}
}, z.array(redSocial).max(10, "Podés agregar hasta diez enlaces sociales.").optional());
