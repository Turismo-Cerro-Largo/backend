# Despliegue de cloud-2

La CI de base vacía, la comprobación posterior al despliegue y las mediciones de latencia se describen en [Verificación de cloud-2](docs/verificacion-cloud-2.md). `pnpm deploy` termina comprobando el recorrido real por Vercel; un fallo del control deja el comando en error y requiere revisar o revertir el despliegue.

Esta rama parte de `loca` y usa PostgreSQL y Storage de un proyecto Supabase nuevo. La API se ejecuta en el Worker `cerro-largo-api-cloud-2` y el frontend se publica en un proyecto Vercel nuevo con `cloud-2` como rama de producción.

## Supabase

1. Creá un proyecto nuevo y un bucket **privado** llamado `cerro-largo-files`. El Worker controla el acceso de lectura a documentos, fotos de perfil y recursos.
2. En el backend, guardá en `.env` la URL directa de PostgreSQL en `DIRECT_URL`. Si tu red no tiene IPv6, usá el pooler en modo sesión, puerto 5432. Activá TLS y codificá los caracteres especiales de la contraseña.
3. Instalá dependencias y ejecutá `pnpm db:deploy`. La migración inicial prepara todas las tablas. La base empieza vacía. Una importación de datos de MySQL o archivos existentes se hace por separado.
4. Si importás datos existentes, conservá los IDs y ajustá las secuencias. En Storage, conservá las rutas de los objetos `publicos/`, `privados/`, `privado/perfiles/`, `publico/eventos/` y `publico/demo/`. Para archivos del catálogo inicial, mantené el prefijo `publicos/seed/`.

## Cloudflare Workers

Revisá el dominio nuevo de Vercel en `APP_PUBLIC_URL`, `APP_ORIGINS` y `GOOGLE_REDIRECT_URI` en `wrangler.jsonc`. Si Google OAuth está habilitado, agregá ese callback en Google Cloud.

El Worker desplegado se conecta a PostgreSQL con el binding `HYPERDRIVE`. Configurá Hyperdrive con el host directo de Supabase, `verify-full` y el certificado raíz de Supabase. Mantené desactivada la caché de consultas para que los cambios de la aplicación se vean de inmediato.

Ejecutá cada comando desde el backend y pegá el valor cuando Wrangler lo pida.

```cmd
pnpm exec wrangler secret put DATABASE_URL
pnpm exec wrangler secret put DATABASE_CA_CERT < prod-ca-2021.crt
pnpm exec wrangler secret put COOKIE_SECRET
pnpm exec wrangler secret put PROXY_IP_SECRET
pnpm exec wrangler secret put SUPABASE_URL
pnpm exec wrangler secret put SUPABASE_SECRET_KEY
pnpm exec wrangler secret put TURNSTILE_SECRET_KEY
pnpm exec wrangler secret put GMAIL_USER
pnpm exec wrangler secret put GMAIL_APP_PASSWORD
```

- `DATABASE_URL` apunta al pooler de Supabase en modo transacción, puerto 6543. Si cargás el certificado raíz de Supabase en `DATABASE_CA_CERT`, omití `sslmode` de esa URL para que el Worker valide TLS con ese certificado. Usá `DIRECT_URL` para migraciones.
- `SUPABASE_SECRET_KEY` es la clave privada `sb_secret_` del proyecto nuevo. Cargala solo en el backend.
- `COOKIE_SECRET` debe ser nuevo, aleatorio y de al menos 32 caracteres.
- `PROXY_IP_SECRET` debe ser aleatorio, de al menos 32 caracteres y exactamente igual al configurado en Vercel. No uses `COOKIE_SECRET` ni una clave pública para este valor. Configuralo antes de probar los POST de autenticación.
- Configurá `TURNSTILE_HOSTNAME` con el dominio del frontend y autorizá ese dominio en el widget. Si activás Google, cargá `GOOGLE_ID` y `GOOGLE_SECRET` de la misma forma.
- Nodemailer usa SMTP de Gmail con TLS en el puerto 465 y `nodejs_compat`. Verificá el envío de los correos de registro y recuperación después del deploy.
- Argon2 conserva los hashes de las cuentas. Las operaciones de contraseña pueden requerir el plan Workers Paid debido al presupuesto de CPU.

Ejecutá `pnpm deploy:check` y después `pnpm deploy`. Para probar localmente el Worker, copiá `.dev.vars.example` a `.dev.vars` y ejecutá `pnpm dev:worker`.

## Vercel

Usá el proyecto Vercel correspondiente y seleccioná `cloud-2` como rama de producción. Cargá `API_URL` sin `/api`, `PUBLIC_MAPBOX_TOKEN`, `PUBLIC_TURNSTILE_SITE_KEY` y `PROXY_IP_SECRET`. SSR y el proxy de `/api` usan solamente `API_URL`; no hay que editar un destino en `vercel.json`.

Desde el repositorio frontend, agregá el mismo `PROXY_IP_SECRET` del Worker como variable privada en los entornos que usen ese backend. Pegá su valor cuando la CLI lo pida:

```cmd
pnpm dlx vercel env add PROXY_IP_SECRET production
pnpm dlx vercel env add PROXY_IP_SECRET preview
```

También se puede cargar desde Settings → Environment Variables. No le agregues prefijo `PUBLIC_` ni lo incluyas en Git. Si Preview utiliza otro Worker, compartí la clave con ese Worker, no con otro entorno. Volvé a desplegar Vercel tras cambiar variables.

Para autocompletar direcciones en el panel, cargá `GEOCODING_REVERSE_URL` con un servicio compatible con Nominatim y apto para las instancias de Vercel. La dirección y la localidad se pueden seguir ingresando manualmente.

## IP del visitante y comprobaciones

Vercel obtiene la IP con `ipAddress(request)`, reemplaza las cabeceras `x-cl360-ip`, `x-cl360-ip-time` y `x-cl360-ip-signature` y firma los POST de `/api/auth/`. La firma incluye IP, hora, método y ruta, y el Worker acepta una diferencia de hasta 90 segundos. No se confía en `X-Forwarded-For` enviado por el navegador.

Si Vercel no tiene una clave de al menos 32 caracteres o no recibe una IP de visitante, devuelve `503`. Si el Worker recibe cabeceras de firma incompletas, vencidas o inválidas, devuelve `503` sin usar la IP de salida de Vercel como sustituto. Solo las peticiones directas, sin ninguna cabecera de firma, usan `CF-Connecting-IP` proporcionada por Cloudflare. Los contadores en Durable Objects distinguen la IP validada y también limitan los intentos de la cuenta.

Antes de publicar, ejecutá desde cada repositorio:

```cmd
pnpm exec vitest run tests/auth-limites.test.ts
```

El comando anterior corresponde al backend. Desde el frontend:

```cmd
node --test tests/proxy-api.test.mjs
```

La prueba del backend comprueba que dos IP firmadas conservan límites separados aunque compartan la misma `CF-Connecting-IP` de salida del proxy. Incluye firmas incorrectas, vencidas y claves ausentes o distintas.

Después del despliegue, comprobá que el catálogo responde `200` y `/api/auth/check` sin sesión responde `401`. Un POST de login con datos de prueba y CAPTCHA inválido, enviado por el frontend con su origen correcto, debe devolver `400` con `TURNSTILE_INVALID`, no `503`. Esto verifica la comunicación firmada sin crear una cuenta ni iniciar sesión. No agotes límites de usuarios reales para probarlos.

Para comprobar la presencia del secreto en el Worker sin mostrar su valor, usá `pnpm exec wrangler secret list`. En Vercel, comprobá la variable y sus entornos en Settings → Environment Variables. Ante un `503`, revisá `API_URL`, la presencia y coincidencia de `PROXY_IP_SECRET`, la IP entregada por Vercel y la hora de la firma. Nunca registres el secreto ni la firma. Si rotás la clave, actualizá ambos servicios de forma coordinada; mientras difieran, los POST de autenticación responderán `503`.
