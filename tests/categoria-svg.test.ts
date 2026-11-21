import { describe, expect, it } from "vitest";
import { limpiarSvg, urlIcono, versionIcono } from "../src/app/categorias/categoria-svg.js";
import { categoria_scheme } from "../src/app/categorias/categorias.scheme.js";

const path = '<path d="M2 2h20v20H2z"/>';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">${path}</svg>`;
describe("SVG de categoría", () => {
	it("acepta SVG tipo Phosphor y produce un dibujo blanco escalable", () => {
		const limpio = limpiarSvg(svg);
		expect(limpio).toContain('viewBox="0 0 24 24"');
		expect(limpio).toContain('fill="#ffffff"');
		expect(limpio).not.toContain("currentColor");
		expect(limpiarSvg(limpio)).toBe(limpio);
	});
	it("conserva los trazos sin relleno y la opacidad de los iconos duotono", () => {
		const limpio = limpiarSvg(
			`<svg viewBox="0 0 256 256" fill="none" stroke="currentColor"><g opacity="0.2">${path}</g></svg>`,
		);
		expect(limpio).toContain('fill="none"');
		expect(limpio).toContain('stroke="#ffffff"');
		expect(limpio).toContain('opacity="0.2"');
	});
	it.each([
		"<script>alert(1)</script>",
		'<foreignObject><div xmlns="http://www.w3.org/1999/xhtml"><img src="x" onerror="alert(1)"/></div></foreignObject>',
		'<image href="https://evil.example/rastrear"/>',
		"<style>@import url(https://evil.example/estilo);</style>",
		'<a href="javascript:alert(1)"><rect width="5" height="5"/></a>',
	])("elimina contenido activo y referencias externas: %s", (peligro) => {
		const limpio = limpiarSvg(`<svg viewBox="0 0 24 24" onload="alert(1)">${path}${peligro}</svg>`);
		expect(limpio).not.toMatch(
			/script|foreignObject|onload|onerror|href=|<image|<style|<a\s|evil\.example|javascript:/i,
		);
	});
	it("elimina estilos y pinturas URL aunque se agreguen en atributos", () => {
		const limpio = limpiarSvg(
			'<svg viewBox="0 0 24 24"><path d="M1 1h10v10z" style="fill:red" fill="url(https://evil.example/x)" stroke="url(#externo)"/></svg>',
		);
		expect(limpio).not.toMatch(/url\(|style=|evil\.example/);
		expect(limpio).toContain("#ffffff");
	});
	it.each([
		"",
		"<img src=x onerror=alert(1)>",
		'<svg viewBox="0 0 -1 0"><path d="M1 1"/></svg>',
		'<svg viewBox="0 0 NaN 24"><path d="M1 1"/></svg>',
		'<svg><path d="M1 1"/></svg>',
		'<svg viewBox="0 0 24 24"></svg>',
	])("rechaza SVG ausente o inválido", (valor) => {
		expect(() => limpiarSvg(valor)).toThrow();
	});
	it("limita tamaño y cantidad de elementos", () => {
		expect(() => limpiarSvg("x".repeat(20001))).toThrow();
		expect(() =>
			limpiarSvg(`<svg viewBox="0 0 24 24">${'<circle r="1"/>'.repeat(301)}</svg>`),
		).toThrow();
	});
	it("exige SVG y color hexadecimal también fuera del formulario", () => {
		const datos = { nombre: "Compras", descripcion: "Comercios", icono: svg, color: "#ABCDEF" };
		expect(categoria_scheme.parse(datos).color).toBe("#abcdef");
		expect(categoria_scheme.safeParse({ ...datos, color: "red; background:url(x)" }).success).toBe(
			false,
		);
		expect(
			categoria_scheme.safeParse({ nombre: "Sin marcador", descripcion: "Prueba" }).success,
		).toBe(false);
	});
	it("genera URL legible y versionada sin usar el nombre como ruta de archivos", () => {
		const icono_version = versionIcono(limpiarSvg(svg));
		expect(urlIcono({ id: 7, nombre: "Café / Restaurantes", icono_version })).toBe(
			`/api/categorias/7/cafe-restaurantes.svg?v=${icono_version}`,
		);
		expect(urlIcono({ id: 7, nombre: "Prueba", icono_version: null })).toBeNull();
		expect(versionIcono(svg + " ")).not.toBe(versionIcono(svg));
	});
});
