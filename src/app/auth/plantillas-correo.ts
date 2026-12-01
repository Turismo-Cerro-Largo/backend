const ENTIDADES_HTML: Readonly<Record<string, string>> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};

/** Escapa caracteres HTML para que los valores del correo no se interpreten como etiquetas. */
function escapar(valor: string) {
	return valor.replace(/[&<>"']/g, (caracter) => ENTIDADES_HTML[caracter] ?? caracter);
}

/** Construye la presentación compartida por los correos de la plataforma. */
function plantilla(titulo: string, resumen: string, contenido: string) {
	return `<!doctype html>
<html lang="es">
	<head>
		<meta charset="utf-8">
		<meta name="viewport" content="width=device-width, initial-scale=1">
		<title>${escapar(titulo)}</title>
	</head>
	<body style="margin:0;padding:0;background-color:#f6f7f2;color:#233c35;font-family:Arial,Helvetica,sans-serif">
		<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapar(resumen)}</div>
		<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f6f7f2">
			<tr>
				<td align="center" style="padding:32px 16px">
					<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;border:1px solid #dce5de;border-radius:20px;background-color:#ffffff">
						<tr>
							<td style="padding:28px 32px;background-color:#245c4e;border-radius:20px 20px 0 0;color:#ffffff;font-size:20px;font-weight:bold">Cerro Largo 360</td>
						</tr>
						<tr>
							<td style="padding:32px">
								<p style="margin:0 0 12px;color:#64736d;font-size:12px;font-weight:bold">SEGURIDAD DE TU CUENTA</p>
								<h1 style="margin:0 0 18px;font-size:28px;line-height:1.25;color:#233c35">${escapar(titulo)}</h1>${contenido}</td>
						</tr>
						<tr>
							<td style="padding:24px 32px;border-top:1px solid #dce5de;color:#64736d;font-size:12px;line-height:1.6">Cerro Largo 360 · Turismo en Cerro Largo, Uruguay.<br>Nunca te pediremos tu contraseña por correo.</td>
						</tr>
					</table>
				</td>
			</tr>
		</table>
	</body>
</html>`;
}

/** Prepara el asunto visual y el contenido de la verificación en texto y HTML. */
export function correoVerificacion(codigo: string) {
	if (!/^\d{6}$/.test(codigo)) {
		throw new Error("Código de verificación inválido.");
	}
	return {
		text: `¡Bienvenido a Cerro Largo 360!

Tu código de verificación es:

${codigo}

Tenés 15 minutos para ingresarlo en nuestra web. No compartas este código.

Si no solicitaste esta cuenta, ignorá este correo.`,
		html: plantilla(
			"Verificá tu cuenta",
			"Tu código de verificación vence en 15 minutos.",
			`<p style="margin:0 0 24px;font-size:16px;line-height:1.7">¡Bienvenido! Ingresá este código en la web para confirmar tu correo electrónico.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
	<tr>
		<td align="center" style="padding:24px 12px;border:1px solid #dce5de;border-radius:12px;background-color:#f6f7f2;font-family:Consolas,monospace;font-size:36px;font-weight:bold;letter-spacing:6px;color:#245c4e">${codigo}</td>
	</tr>
</table>
<p style="margin:20px 0 0;font-size:14px;line-height:1.7">El código vence en <strong>15 minutos</strong>. No lo compartas con nadie.</p>
<p style="margin:20px 0 0;color:#64736d;font-size:13px;line-height:1.7">Si no solicitaste esta cuenta, podés ignorar este correo.</p>`,
		),
	};
}

/** Prepara el contenido del correo de recuperación en texto y HTML. */
export function correoRecuperacion(enlace: string) {
	const url = new URL(enlace);
	if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
		throw new Error("Enlace de recuperación inválido.");
	}
	const seguro = escapar(url.href);
	return {
		text: `Recibimos una solicitud para cambiar tu contraseña.

Abrí este enlace en los próximos 20 minutos:
${url.href}

Solo se puede usar una vez. Si no lo solicitaste, ignorá este mensaje; tu contraseña no cambió.`,
		html: plantilla(
			"Recuperá tu acceso",
			"Tu enlace para cambiar la contraseña vence en 20 minutos.",
			`<p style="margin:0 0 24px;font-size:16px;line-height:1.7">Recibimos una solicitud para cambiar la contraseña de tu cuenta. Podés elegir una nueva desde este enlace.</p>
<table role="presentation" cellpadding="0" cellspacing="0">
	<tr>
		<td style="border-radius:10px;background-color:#245c4e">
			<a href="${seguro}" style="display:inline-block;padding:16px 24px;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">Elegir una nueva contraseña</a>
		</td>
	</tr>
</table>
<p style="margin:24px 0 0;font-size:14px;line-height:1.7">El enlace vence en <strong>20 minutos</strong> y se puede usar una sola vez.</p>
<p style="margin:20px 0 8px;color:#64736d;font-size:13px;line-height:1.7">Si el botón no funciona, copiá este enlace en tu navegador:</p>
<p style="margin:0;font-size:12px;line-height:1.6;word-break:break-all">
	<a href="${seguro}" style="color:#245c4e;text-decoration:underline">${seguro}</a>
</p>
<p style="margin:24px 0 0;color:#64736d;font-size:13px;line-height:1.7">Si no hiciste esta solicitud, ignorá este correo. Tu contraseña no cambió.</p>`,
		),
	};
}
