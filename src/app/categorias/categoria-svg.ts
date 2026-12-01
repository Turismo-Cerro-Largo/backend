import { createHash } from "node:crypto";
import createDOMPurify from "dompurify";
import { JSDOM } from "jsdom";
import { BadRequestError } from "../../configuracion/AppError.js";

const ventana = new JSDOM("").window;
const purificar = createDOMPurify(ventana);
const opciones = {
	ALLOWED_TAGS: [
		"svg",
		"g",
		"path",
		"circle",
		"ellipse",
		"rect",
		"line",
		"polyline",
		"polygon",
		"title",
	],
	ALLOWED_ATTR: [
		"xmlns",
		"viewBox",
		"width",
		"height",
		"fill",
		"stroke",
		"stroke-width",
		"stroke-linecap",
		"stroke-linejoin",
		"fill-rule",
		"clip-rule",
		"opacity",
		"fill-opacity",
		"stroke-opacity",
		"d",
		"cx",
		"cy",
		"r",
		"rx",
		"ry",
		"x",
		"y",
		"x1",
		"x2",
		"y1",
		"y2",
		"points",
		"transform",
	],
	ALLOW_DATA_ATTR: false,
	ALLOW_ARIA_ATTR: false,
};

/**
 * Conserva únicamente las formas y atributos SVG permitidos. Rechaza dibujos inválidos o
 * demasiado grandes.
 */
export function limpiarSvg(valor: unknown) {
	if (typeof valor !== "string" || !valor.trim() || Buffer.byteLength(valor) > 20000) {
		throw new BadRequestError("Pegá un SVG de hasta 20 KB.");
	}
	const limpio = purificar.sanitize(valor, opciones);
	const documento = new ventana.DOMParser().parseFromString(limpio, "image/svg+xml");
	const raiz = documento.documentElement;
	if (
		documento.querySelector("parsererror") ||
		raiz.localName !== "svg" ||
		!raiz.querySelector("path,circle,ellipse,rect,line,polyline,polygon")
	) {
		throw new BadRequestError("El SVG debe contener un dibujo válido.");
	}
	const caja = raiz
		.getAttribute("viewBox")
		?.trim()
		.split(/[\s,]+/)
		.map(Number);
	if (
		!caja ||
		caja.length !== 4 ||
		caja.some((n) => !Number.isFinite(n) || Math.abs(n) > 1000000) ||
		caja[2]! <= 0 ||
		caja[3]! <= 0
	) {
		throw new BadRequestError("El SVG debe incluir un viewBox válido.");
	}
	const elementos = [raiz, ...raiz.querySelectorAll("*")];
	if (elementos.length > 300) {
		throw new BadRequestError("El SVG es demasiado complejo.");
	}
	for (const elemento of elementos) {
		for (const atributo of ["fill", "stroke"]) {
			const color = elemento.getAttribute(atributo);
			if (color !== null) {
				elemento.setAttribute(atributo, color.trim().toLowerCase() === "none" ? "none" : "#ffffff");
			}
		}
	}
	if (!raiz.hasAttribute("fill")) {
		raiz.setAttribute("fill", "#ffffff");
	}
	raiz.setAttribute("xmlns", "http://www.w3.org/2000/svg");
	raiz.setAttribute("width", "32");
	raiz.setAttribute("height", "32");
	return purificar.sanitize(new ventana.XMLSerializer().serializeToString(raiz), opciones);
}

/** Construye la URL del SVG de una categoría incluyendo su versión de caché. */
export function urlIcono(categoria: { id: number; nombre: string; icono_version: string | null }) {
	if (!categoria.icono_version) {
		return null;
	}
	const nombre =
		categoria.nombre
			.normalize("NFD")
			.replace(/\p{M}/gu, "")
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "") || "categoria";
	return `/api/categorias/${categoria.id}/${nombre}.svg?v=${categoria.icono_version}`;
}

/** Prepara la categoría para el frontend sin exponer el SVG pegado por el administrador. */
export function categoriaPublica<
	T extends { id: number; nombre: string; icono_version: string | null },
>(categoria: T) {
	const { icono_version, ...datos } = categoria;
	return { ...datos, icono_url: urlIcono(categoria) };
}

/** Calcula una versión del dibujo para renovar su caché cuando cambia el contenido. */
export const versionIcono = (svg: string) => {
	return createHash("sha256").update(svg).digest("hex").slice(0, 16);
};
