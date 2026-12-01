# Guía de calidad del backend

Esta guía adapta principios de Robert C. Martin al backend existente. Es una síntesis de trabajo, no una copia completa de sus libros ni una certificación de que todo el código ya los cumple.

## Recursos y capas

- Cada recurso conserva su carpeta en src/app. Sus variantes públicas, de administrador y de organizador comparten las reglas que correspondan.
- app-router.ts monta las rutas. El controller interpreta HTTP, aplica autorización y devuelve la respuesta; el service coordina el caso de uso y sus reglas; el repository concentra las consultas y transacciones.
- Las reglas de negocio deben poder probarse sin construir una petición Hono. Evitá pasar Context, Request o Response a servicios nuevos.
- Los servicios no importan controllers. Cuando una integración dificulte probar una regla, introducí un contrato pequeño en la capa que lo necesita y un adaptador para implementarlo. No agregues interfaces sin una necesidad concreta.
- Una estructura controller/service/repository por sí sola no garantiza Clean Architecture: también importa la dirección de las dependencias.

## Código sencillo

- Usá nombres expresivos, acordes al español y a las convenciones existentes del recurso.
- Cada función debe tener una responsabilidad clara. Separá funciones extensas cuando mezclen validación, reglas, persistencia o entrega de correo; no las fragmentes solo para cumplir un número de líneas.
- Preferí retornos tempranos y composición a condiciones profundamente anidadas.
- Extraé duplicación cuando represente la misma regla de negocio. Dos fragmentos parecidos con motivos distintos para cambiar no tienen que compartir abstracción.
- Usá constantes para límites y estados con significado. Conservá los contratos públicos y los tipos existentes al refactorizar.
- Evitá dependencias, jerarquías y patrones que todavía no hacen falta. Los comentarios deben explicar una decisión necesaria, no repetir lo que hace el código.

## Errores y seguridad

- Conservá AppError y el manejador global. No captures errores para devolver éxito, ocultar fallos o duplicar respuestas HTTP dentro de servicios.
- Validá la entrada con los esquemas del recurso. Revisá rol y propiedad del recurso antes de una mutación.
- Conservá los límites por IP y cuenta, Turnstile, validación de origen, sesiones revocables y protección de archivos.
- No registres secretos, contraseñas, cookies, códigos ni tokens. Diferenciá errores internos de mensajes seguros para el usuario.

## Persistencia e integraciones

- Mantené consultas y transacciones en repositories. Las operaciones que deban ser atómicas comparten una transacción; no agregues transacciones por rutina.
- Correo, almacenamiento y runtime son detalles externos. Conservá su configuración y su tratamiento de errores en los adaptadores existentes.
- Medí antes de cambiar conexiones, caché o consultas. No cambies el esquema ni apliques migraciones remotas como parte de una limpieza de estilo.
- loca mantiene MySQL/MariaDB y Node.js. cloud-2 mantiene PostgreSQL, Hyperdrive, Supabase Storage y Workers con nodejs_compat.

## Verificación de cambios

- Revisá los consumidores y las pruebas del módulo antes de editarlo.
- Comprobá tipos con pnpm exec tsc --noEmit y ejecutá las pruebas relevantes con Vitest. pnpm check reúne tipos, lint y formato sin modificar archivos.
- Las pruebas deben verificar comportamiento: permisos, validaciones, estados, errores y efectos. Un refactor debe conservar rutas, respuestas y reglas.
- Las pruebas con escritura requieren una base aislada; nunca uses producción para probar un refactor.

## Skills y fuentes

Las skills senior-backend y clean-code están instaladas en Codex. Leé la que corresponda antes de aplicarla; los scripts o ejemplos de una skill no sustituyen los controles reales del proyecto. Las referencias de senior-backend contienen plantillas genéricas, por lo que no deben tratarse como una auditoría o una implementación validada.

- [Senior Backend](https://www.aitmpl.com/component/skills/development/senior-backend)
- [Clean Code](https://www.aitmpl.com/component/skills/development/clean-code)
- [Clean Architecture — Robert C. Martin](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [Single Responsibility Principle — Robert C. Martin](https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html)
