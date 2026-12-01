/** Convierte el titulo en un identificador legible para la URL del evento. */
export function slugEvento(titulo: string) {
	const base = titulo
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 150)
		.replace(/-+$/g, "");
	return !base ||
		/^\d+$/.test(base) ||
		[
			"status",
			"organizador",
			"carnaval-melo-2026",
			"mega-show-moto-2026",
			"lanzamiento-semana-melo-2026",
		].includes(base)
		? "evento-" + (base || "cerro-largo")
		: base;
}
