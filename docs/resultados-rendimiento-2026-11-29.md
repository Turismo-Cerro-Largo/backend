# Medición exploratoria del 29/11/2026

Se ejecutaron 80 peticiones de solo lectura desde el equipo de trabajo, ocho por escenario y concurrencia. Todas devolvieron el estado esperado. Se usó un ID de sesión sintético inexistente, sin cuentas reales.

| Recorrido | p50 con 1 petición simultánea | p95 con 1 | p50 con 4 | p95 con 4 |
| --- | ---: | ---: | ---: | ---: |
| Catálogo por Vercel | 144 ms | 545 ms | 150 ms | 639 ms |
| Sesión por Vercel | 117 ms | 131 ms | 125 ms | 198 ms |
| Página SSR de eventos con cookie sintética | 1086 ms | 1428 ms | 1084 ms | 2466 ms |
| Catálogo directo al Worker | 164 ms | 526 ms | 164 ms | 656 ms |
| Sesión directa al Worker | 85 ms | 118 ms | 103 ms | 558 ms |

Los tiempos de creación y desconexión de Prisma registrados por el reloj del Worker fueron 0 ms en estas muestras. La resolución y las restricciones del reloj no permiten interpretarlo como coste real cero ni separar el tiempo CPU fino. La fase `application` sí incluye I/O: por Vercel, el catálogo registró p50 de 27 ms tanto con concurrencia 1 como 4; la sesión, 13 ms. No equivale a tiempo SQL aislado.

No hay evidencia en esta muestra que justifique compartir sockets o un cliente Prisma entre peticiones del Worker. Se conserva el cliente por petición y el pool de Hyperdrive. La página SSR muestra más latencia que las peticiones API individuales; atribuirla a Prisma requeriría trazar sus consultas y otras cargas por separado.

Con ocho muestras, p95 coincide con el máximo. La medición mezcla conexiones frías y calientes, depende de la red y de las regiones elegidas por Vercel y Cloudflare; la diferencia entre acceso directo y proxy no representa por sí sola el coste del proxy. No se midió un usuario autenticado real ni capacidad máxima.

Los valores completos están en [medicion-produccion-2026-11-29.json](medicion-produccion-2026-11-29.json). El procedimiento reproducible está en [verificacion-cloud-2.md](verificacion-cloud-2.md).
