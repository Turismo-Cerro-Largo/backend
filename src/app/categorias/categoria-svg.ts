import { createHash } from "node:crypto";
import { DOMParser, DOMImplementation, XMLSerializer } from "@xmldom/xmldom";
import { BadRequestError } from "../../configuracion/AppError.js";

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

/** Conserva únicamente las formas y atributos SVG permitidos. Rechaza dibujos inválidos o demasiado grandes. */
export function limpiarSvg(valor: unknown) {
	if (typeof valor !== "string" || !valor.trim() || Buffer.byteLength(valor) > 20000) {
		throw new BadRequestError("Pegá un SVG de hasta 20 KB.");
	}
	if (/<!DOCTYPE|<!ENTITY/i.test(valor)) {
		throw new BadRequestError("El SVG no admite entidades.");
	}
	let documento;
	try {
		documento = new DOMParser({
			onError: () => {
				throw new Error("XML inválido");
			},
		}).parseFromString(valor, "image/svg+xml");
	} catch {
		throw new BadRequestError("El SVG debe contener un dibujo válido.");
	}
	const original = documento.documentElement;
	if (!original || original.tagName !== "svg") {
		throw new BadRequestError("El SVG debe contener un dibujo válido.");
	}
	const limpio = new DOMImplementation().createDocument("http://www.w3.org/2000/svg", "svg", null);
	const raiz = limpio.documentElement!;
	let cantidad = 0;
	function copiar(origen: NonNullable<typeof original>, destino: typeof raiz) {
		if (++cantidad > 300) {
			throw new BadRequestError("El SVG es demasiado complejo.");
		}
		for (let i = 0; i < origen.attributes.length; i++) {
			const atributo = origen.attributes.item(i)!;
			if (destino === raiz && ["width", "height"].includes(atributo.name)) {
				continue;
			}
			if (opciones.ALLOWED_ATTR.includes(atributo.name) && atributo.name !== "xmlns") {
				destino.setAttribute(atributo.name, atributo.value);
			}
		}
		for (let hijo = origen.firstChild; hijo; hijo = hijo.nextSibling) {
			if (hijo.nodeType === 1) {
				const elemento = hijo as typeof raiz;
				if (!opciones.ALLOWED_TAGS.includes(elemento.tagName) || elemento.tagName === "svg") {
					continue;
				}
				const nuevo = limpio.createElementNS("http://www.w3.org/2000/svg", elemento.tagName);
				destino.appendChild(nuevo);
				copiar(elemento, nuevo);
			} else if (hijo.nodeType === 3 && origen.tagName === "title") {
				destino.appendChild(limpio.createTextNode(hijo.nodeValue || ""));
			}
		}
	}
	copiar(original, raiz);
	const elementos = [raiz, ...Array.from(raiz.getElementsByTagName("*"))];
	if (
		!elementos.some((elemento) =>
			["path", "circle", "ellipse", "rect", "line", "polyline", "polygon"].includes(
				elemento.tagName,
			),
		)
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
	return new XMLSerializer().serializeToString(raiz);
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
