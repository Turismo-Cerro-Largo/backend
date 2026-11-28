# Límites de autenticación en cloud-2

Los POST de login, registro, recuperación y verificación tienen un límite por IP antes de procesar el cuerpo. Los límites por cuenta, correo o token siguen vigentes después. Cada clave tiene su Durable Object RateLimiter; la clave se hashea y el contador se persiste con vencimiento de 15 minutos. Las alarmas limpian los contadores vencidos. No se usa la cookie como identificador del visitante anónimo.

Login permite 60 solicitudes por IP y 20 por cuenta por ventana. Registro y reenvío permiten 10 por IP; confirmar códigos o recuperación permite 30 por IP. Turnstile sigue siendo obligatorio donde ya se utilizaba. Los cupos globales de envío de correo permanecen como defensa del servicio de correo.

El middleware de Vercel firma IP, hora, método y ruta. El Worker verifica la firma HMAC y solo entonces usa la IP reenviada. Para acceso directo usa CF-Connecting-IP; nunca confía en X-Forwarded-For enviado libremente. Las firmas vencen a los 90 segundos. PROXY_IP_SECRET debe tener el mismo valor privado en ambos proveedores, con al menos 32 caracteres. No usar una variable PUBLIC_.

## Antes de desplegar

La clave compartida ya está preparada en .env.local del frontend cloud-2 y .dev.vars del backend cloud-2, ambos excluidos de Git. Copiar ese valor a PROXY_IP_SECRET en Vercel (Production y Preview) y a un secreto del Worker:

    pnpm exec wrangler secret put PROXY_IP_SECRET

No introducir la clave en el comando: pegarla cuando Wrangler la solicite. Los ejemplos contienen únicamente el nombre de la variable. La configuración wrangler.jsonc incluye el binding RATE_LIMITER y la migración v1-rate-limiter, con new_sqlite_classes. El despliegue crea el namespace; no requiere migración PostgreSQL ni cambiar dominios. Desplegar el backend y luego el frontend.

Sin clave en Vercel, el middleware rechaza los POST de autenticación con 503 para evitar enviar una IP sin verificar. Los GET de OAuth no pasan por ese límite. El desarrollo con Node mantiene los contadores locales en memoria; los Workers exigen el binding del Durable Object.

El endpoint existente /api/healt exige una sesión vigente con rol ADMINISTRADOR. Sin cookie o con cookie inválida devuelve 401; otros roles reciben 403 antes de consultar la base.
