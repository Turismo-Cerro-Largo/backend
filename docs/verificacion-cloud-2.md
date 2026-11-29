# Verificación de cloud-2

## Base vacía en GitHub Actions

`verificar.yml` levanta PostgreSQL 17 con healthcheck. La base `cerrolargo_ci` empieza vacía. Se crean únicamente los roles sin login `anon` y `authenticated`, presentes en Supabase y necesarios para los REVOKE del historial. Después se aplican todas las migraciones dos veces para verificar que la segunda ejecución no modifica nada.

`scripts/ci-database.ts` comprueba el historial aplicado y consulta los modelos reales, incluidos sesiones, slug y redes sociales. Prueba una escritura y lectura dentro de una transacción que termina en rollback. Finalmente arranca Hono por HTTP en un puerto local y comprueba catálogo, sesión y health privado. El script se niega a ejecutar fuera de `NODE_ENV=test`, localhost y la base `cerrolargo_ci`. No utiliza Supabase de producción.

Las consultas y el servidor HTTP de CI usan el cliente Prisma generado para Node. El cliente de Workers necesita su runtime WASM y se comprueba mediante empaquetado y el recorrido desplegado. Las pruebas del backend no requieren un checkout del frontend. Cada repositorio comprueba su parte del contrato de firma.

## Recorrido desplegado

`pnpm deploy` publica el Worker y ejecuta `scripts/comprobar-despliegue.mjs`. Si el control falla, el comando termina con error aunque Cloudflare ya haya publicado: no es una transacción ni un rollback automático.

El workflow del frontend se activa con `deployment_status: success` de Vercel y llama al workflow reutilizable del backend. El backend también lo ejecuta después de pushes a `cloud-2`. Ambos admiten ejecución manual. No necesita contraseñas ni secretos de usuarios: consulta el catálogo, comprueba `401` sin sesión y health privado, verifica el redirect y la cookie de Google y envía los formularios de login y ambos registros con CAPTCHA deliberadamente inválido. Los tres deben devolver `TURNSTILE_INVALID`; un `503` o un binding ausente hacen fallar el control. No crea cuentas, no envía correos y no resuelve CAPTCHAs. No verifica un login completo de una cuenta real.

Para ejecutarlo a mano:

```sh
pnpm smoke:prod
node --test tests/despliegue.test.mjs
```

`SMOKE_FRONTEND_URL` permite verificar una URL HTTPS del proyecto en Vercel. `SMOKE_VERSION_DOCUMENTOS` permite indicar la versión de términos que espera el formulario de organizador; debe actualizarse si cambia ese contrato. El script envía solo datos sintéticos y rechaza destinos fuera del proyecto. El origen autorizado sigue siendo el dominio público de producción.

## Medición de Prisma y navegación

El Worker expone únicamente duraciones agregadas en `Server-Timing`: `prisma_create` mide construir el cliente, `application` incluye las consultas, conexión y lógica de la petición, y `prisma_close` mide desconectarlo. No incluye SQL, credenciales, IP ni identificadores de usuarios. Crear el cliente no abre necesariamente una conexión: estos números no aíslan por sí solos el coste SQL o el handshake.

```sh
pnpm bench:prod
```

`scripts/medir-produccion.mjs` hace 80 peticiones de solo lectura: ocho muestras por escenario, con concurrencia 1 y 4. Compara catálogo y consulta de sesión por Vercel y directamente al Worker, y carga `/eventos` con un ID de sesión sintético inexistente para ejercitar SSR y la consulta de sesión. Guarda p50, p95 y máximo en `medicion-produccion.json`; `BENCH_OUTPUT` cambia el archivo de salida. El script espera `401` para el ID inexistente y no usa sesiones reales ni agota límites de autenticación.

Es una medición exploratoria desde una ubicación, con pocas muestras y mezcla de conexiones frías y calientes. No es una prueba de carga ni una garantía de capacidad. El tiempo total incluye red y proxy; `application` no equivale al tiempo SQL aislado. El reloj de Workers tiene resolución limitada: una fase que informa 0 ms no demuestra que su coste real sea cero. Se mantiene un cliente por petición con una conexión máxima y Hyperdrive como pool, siguiendo el [ciclo recomendado por Cloudflare](https://developers.cloudflare.com/hyperdrive/concepts/connection-lifecycle/). No se comparte un cliente con sockets entre peticiones del Worker.
