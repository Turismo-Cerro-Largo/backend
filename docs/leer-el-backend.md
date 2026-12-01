# Cómo leer el backend

Este backend recibe las peticiones de la web, comprueba los permisos y trabaja con la base de datos. El punto de partida es `src/index.ts`, que inicia el servidor. `src/app.ts` configura la seguridad, monta los recursos y registra la documentación.

## Una petición, paso a paso

Por ejemplo, cuando la web consulta los eventos:

1. El navegador pide `GET /api/eventos`.
2. `src/app/app-router.ts` encuentra el controller de eventos.
3. `src/app/eventos/eventos.controller.ts` lee los parámetros y llama al servicio.
4. `src/app/eventos/eventos.service.ts` valida los filtros y decide qué eventos pueden mostrarse.
5. `src/app/eventos/eventos.repository.ts` hace la consulta con Prisma.
6. El controller devuelve el resultado como JSON, que el frontend utiliza para mostrar las tarjetas.

En una operación privada, el middleware comprueba primero la sesión y el rol. El servicio también revisa la propiedad del contenido cuando corresponde. El frontend no puede saltarse estos permisos.

## Qué significa cada archivo

| Archivo o carpeta | Para qué sirve |
| --- | --- |
| `*.controller.ts` | Recibe HTTP y construye la respuesta. Incluye la descripción de cada ruta para Swagger. |
| `*.service.ts` | Aplica las reglas: qué se permite, qué se rechaza y qué se guarda. |
| `*.repository.ts` | Consulta o modifica la base de datos. Las transacciones agrupan cambios que deben completarse juntos. |
| `*.schema.ts` o `*.scheme.ts` | Define los campos y formatos permitidos mediante Zod. Se conservan ambos nombres existentes. |
| `src/middleware/` | Comprobaciones reutilizables: sesión, rol, origen, captcha, tamaño y archivos. |
| `src/configuracion/` | Entorno, conexión a la base y manejo de errores. |
| `src/documentacion/` | Configuración de Swagger y generación del contrato OpenAPI. |
| `prisma/schema.prisma` | Modelos y relaciones de la base. Las migraciones guardan su historial de cambios. |
| `tests/` | Pruebas del comportamiento esperado. Las de integración requieren una base aislada. |

## Recursos

Los recursos están en `src/app/`. `eventos`, `ubicaciones`, `localidades` y `categorias` forman el catálogo. `usuarios`, `organizadores` y `turista` gestionan las cuentas y sus paneles. `comentarios` y `favoritos` reúnen las opiniones y lugares guardados. `auth` gestiona login, registro y correo; `sesiones` conserva las sesiones revocables. `archivos`, `recursos` y `catalogo` trabajan con las imágenes, videos y su visibilidad. `transporte` contiene empresas y horarios. `dashboard` consulta el resumen administrativo y `health` comprueba la API y la base. `shared` contiene reglas compartidas, no otro recurso público.

Los sufijos `.admin` y `.organizador` indican quién usa esa variante. El recurso sigue siendo el mismo: un evento público y uno administrado comparten su módulo y sus reglas.

## Cómo entender una función

Los comentarios `/** ... */` explican la responsabilidad de las funciones con nombre y los métodos de servicios y repositorios. En VS Code podés colocar el cursor sobre el nombre para leerlos, o usar «Ir a definición» para ver su implementación. Los parámetros y resultados se describen también mediante sus tipos de TypeScript.

`async` indica que la función trabaja con operaciones que pueden tardar, como una consulta a la base. `await` espera su resultado. `return` devuelve un valor. `throw` interrumpe la operación con un error. `Promise.all` ejecuta varias consultas independientes y espera todos sus resultados. `unknown` representa datos que todavía necesitan validación; no significa que sean seguros.

Las validaciones se escriben antes del guardado. Los bloques `if` tienen llaves para que se vea qué instrucciones pertenecen a cada condición. Los controllers usan `contexto` para referirse a la petición y su respuesta.

## Errores y sesiones

`AppError` representa un error esperado. El manejador de `src/configuracion/configuracion.ts` lo convierte en una respuesta: 400 para datos inválidos, 401 para sesión inválida, 403 para acceso prohibido, 404 para contenido no disponible y 409 para un conflicto. Un error inesperado devuelve 500 sin exponer sus detalles.

La cookie `session` contiene un ID aleatorio. La base guarda su hash, la cuenta y las fechas de la sesión. La contraseña también se guarda como hash; no puede recuperarse como texto. El cierre de sesión revoca la sesión del servidor. La verificación del correo habilita el correo de la cuenta, pero no inicia sesión automáticamente.

## Swagger y OpenAPI

Iniciá sesión como administrador en la web y abrí **Documentación de la API** desde el menú del dashboard. La navegación abre `/api/docs` en el mismo dominio, por lo que el navegador conserva su cookie HttpOnly a través del proxy. No abras Swagger directamente en otro dominio del backend esperando compartir una cookie del frontend.

- `/api/docs` muestra Swagger. Sin sesión, redirige al login del frontend. Un turista u organizador no puede acceder.
- `/api/openapi.json` devuelve el contrato OpenAPI 3.1. También requiere sesión administradora y responde 401 o 403 si falta acceso.
- Las operaciones se agrupan por recurso y explican finalidad, permisos, parámetros de ruta, cuerpos y estados de respuesta.
- Los cuerpos reutilizan los esquemas Zod. Las comprobaciones que dependen de varios campos o de la base siguen ejecutándose en el servicio; JSON Schema no representa todas esas reglas.
- Swagger permite probar consultas GET. Las escrituras se hacen desde los formularios del sitio para conservar origen autorizado, captcha y gestión de archivos.
- OpenAPI documenta la API HTTP. Los comentarios del código explican las funciones internas: son documentos distintos y complementarios.

La interfaz de Swagger carga sus archivos visuales desde jsDelivr únicamente al abrir la documentación. No se carga en el resto del sitio. El contrato no se envía al validador público de Swagger.

## Comprobar un cambio

```sh
pnpm exec tsc --noEmit
pnpm test
pnpm format:check
pnpm lint
```

`pnpm format` aplica el formato al código fuente; no cambia sus reglas. Las comprobaciones `format:check` y `lint` no escriben archivos. No uses un reset de Prisma para comprobar un cambio: borra datos. Las pruebas que escriben en MySQL solo se habilitan cuando la configuración identifica una base aislada de pruebas.

También podés ejecutar `pnpm check` para comprobar tipos, lint y formato con un solo comando, sin modificar archivos ni generar una compilación. Las pruebas usan un worker a la vez para reducir el consumo de memoria en desarrollo.
