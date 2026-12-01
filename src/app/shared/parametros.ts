/**
 * Devuelve un entero positivo seguro o null si el parametro no representa un
 * identificador valido.
 */
export function idValido(value: string) {
	const id = Number(value);
	return /^\d+$/.test(value) && Number.isSafeInteger(id) && id > 0 ? id : null;
}
