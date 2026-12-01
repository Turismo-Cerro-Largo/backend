import type { ContentfulStatusCode } from "hono/utils/http-status";

/** Error esperado de la aplicacion. El manejador global lo convierte en una respuesta HTTP. */
export class AppError extends Error {
	constructor(
		message: string,
		public readonly statusCode: ContentfulStatusCode,
	) {
		super(message);

		this.name = this.constructor.name;

		Error.captureStackTrace(this, this.constructor);
	}
}

export class BadRequestError extends AppError {
	constructor(message = "Bad Request") {
		super(message, 400);
	}
}

export class UnauthorizedError extends AppError {
	constructor(message = "Unauthorized") {
		super(message, 401);
	}
}

export class ForbiddenError extends AppError {
	constructor(message = "Forbidden") {
		super(message, 403);
	}
}

export class NotFoundError extends AppError {
	constructor(message = "Not Found") {
		super(message, 404);
	}
}

export class ConflictError extends AppError {
	constructor(message = "Conflict") {
		super(message, 409);
	}
}

export class PayloadTooLargeError extends AppError {
	constructor(message = "El cuerpo de la solicitud es demasiado grande.") {
		super(message, 413);
	}
}

export class CuentaBloqueadaError extends ForbiddenError {
	readonly code = "CUENTA_BLOQUEADA";
	constructor() {
		super("Tu cuenta está bloqueada.");
	}
}
