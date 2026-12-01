import { googleAuth } from "@hono/oauth-providers/google";
import { env } from "../configuracion/env.js";

/** Configura OAuth con Google utilizando las credenciales y la redirección del entorno. */
export const Google = () => {
	return googleAuth({
		client_id: env.GOOGLE_ID ?? "",
		client_secret: env.GOOGLE_SECRET ?? "",
		scope: ["openid", "email", "profile"],
	});
};
