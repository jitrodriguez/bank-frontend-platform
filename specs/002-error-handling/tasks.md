# Tareas · Manejo de errores del cliente HTTP

[Especificación aprobada](spec.md) · [Plan aprobado](plan.md)

Las rutas de prueba reflejan la [migración 009](../009-vitest-typescript/tasks.md). La evidencia previa se conserva en [la revisión 8093a3f](https://github.com/jitrodriguez/bank-frontend-platform/blob/8093a3f/specs/002-error-handling/tasks.md).

Las 14 tareas están implementadas y sus pruebas locales pasaron. La columna de pruebas describe los casos reproducibles. Las [pruebas de 001](../../packages/http-client/test/client.test.ts) se conservan como regresión y su evidencia sigue en [001 · Tareas](../001-http-client/tasks.md).

## Tareas y pruebas

Los cambios de la librería se limitan a `packages/http-client/src/`, con exportaciones desde `index.ts`. Cada fila tiene en `packages/http-client/test/error-handling.test.ts` un caso de Vitest cuyo nombre empiece por el identificador del criterio entre corchetes, por ejemplo `[AC-01]`. Se usan Fetch inyectado, datos ficticios y un reloj simulado para los plazos. Las pruebas adicionales de paquete e integración se detallan debajo.

| Estado     | Tarea                                                                                                          | FR                  | AC    | Prueba o evidencia esperada                                                                                                                                                                                                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------- | ------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Verificada | T-01 · Exportar la unión `HttpClientError` y el predicado `isHttpClientError` con la marca compartida del plan | FR-01               | AC-01 | Generar las siete categorías mediante la API pública. Comprobar que son errores reconocibles con mensaje técnico y que el predicado rechaza `null` y un `Error` común. Completar la prueba de paquete.                                                                                                       |
| Verificada | T-02 · Validar la fábrica y centralizar la validación del plazo                                                | FR-02, FR-07        | AC-02 | Con `assert.throws`, exigir `CONFIG` sin envíos ante ausencia de base o transporte disponible, encabezado `X Invalid` o plazo de 0, −1, 1.5, NaN, Infinity o 2147483648 ms. Aceptar `/api` y los límites 1 y 2147483647 ms.                                                                                  |
| Verificada | T-03 · Clasificar destinos prohibidos conservando `TypeError`                                                  | FR-02, FR-08        | AC-03 | Para `https://example.org`, `//example.org` y una ruta con barra invertida, exigir con `assert.rejects` que el mismo error sea `TypeError` y `VALIDATION`. Contar cero llamadas.                                                                                                                             |
| Verificada | T-04 · Validar opciones locales y serializar antes de enviar                                                   | FR-02, FR-07        | AC-04 | Intentar POST a `/movements` con cuerpo circular, cuerpo que no produce texto JSON, encabezado `X Invalid` o plazo local de −1 ms por separado. Exigir `VALIDATION`, causa si la serialización lanza y cero envíos. Repetir con un cuerpo válido y comprobar éxito.                                          |
| Verificada | T-05 · Conservar el JSON de errores HTTP y limitar el mensaje técnico                                          | FR-01, FR-03, FR-08 | AC-05 | Reproducir el 422 de AC-05. Comprobar `HTTP`, estado, igualdad del JSON completo en `data` y mensaje con 422 sin token, referencia, importe, código ni texto del servidor. Interceptar la consola y exigir cero registros.                                                                                   |
| Verificada | T-06 · Conservar el estado HTTP cuando falla la lectura o el análisis                                          | FR-03, FR-05        | AC-06 | Entregar tres 503 con cuerpo vacío, HTML y flujo interrumpido. Exigir `HTTP`, estado 503 y `data === undefined`. Comprobar identidad de la causa de interrupción.                                                                                                                                            |
| Verificada | T-07 · Separar lectura completa y análisis JSON de respuestas 2xx                                              | FR-04               | AC-07 | Entregar 200 con texto vacío, espacios o `{"id":`. Exigir `PARSE` con el error original de análisis en `cause`.                                                                                                                                                                                              |
| Verificada | T-08 · Preservar respuestas sin contenido y valores JSON válidos                                               | FR-04               | AC-08 | Verificar que 204 y 205 resuelven `undefined` sin leer el cuerpo y que tres 200 con `null`, `false` y `0` devuelven exactamente esos valores.                                                                                                                                                                |
| Verificada | T-09 · Clasificar fallos de envío y lectura 2xx                                                                | FR-01, FR-05        | AC-09 | Sin plazo ni cancelación, provocar un rechazo antes de recibir respuesta y una interrupción del cuerpo 200 con un `SyntaxError` inyectado. En ambos casos exigir `NETWORK`, ausencia de `status` e identidad de la causa.                                                                                    |
| Verificada | T-10 · Aislar la cancelación externa por petición                                                              | FR-06, FR-08        | AC-10 | Lanzar tres GET con señales distintas. Precancelar la primera y cancelar la segunda en curso. Exigir dos `ABORT` con sus motivos, éxito de la tercera y dos envíos. Sin plazo, comprobar identidad de las señales enviadas.                                                                                  |
| Verificada | T-11 · Mantener desactivado el plazo cuando se omiten ambas opciones                                           | FR-07               | AC-11 | Sin timeout global ni local, avanzar hasta 10 s y comprobar que la operación sigue activa. Entregar JSON válido a los 12 s y comprobar que resuelve sin cancelación.                                                                                                                                         |
| Verificada | T-12 · Aplicar prioridad local y cancelar el transporte al vencer                                              | FR-07               | AC-12 | Con plazo global de 10 s, iniciar dos peticiones. La primera con plazo local de 5 s debe abortar su señal y rechazar con `TIMEOUT` a los 5 s. Resolver la segunda a los 7 s. Dejar vencer una tercera a los 10 s desde su envío.                                                                             |
| Verificada | T-13 · Resolver una sola vez durante la lectura y liberar temporizadores y escuchas                            | FR-06, FR-07        | AC-13 | Con plazo de 1000 ms, entregar encabezados a los 100 ms y mantener pendiente el cuerpo. Cancelar a los 900 o 1100 ms y exigir respectivamente `ABORT` o `TIMEOUT`. Repetir con 503 y transporte que ignore la señal. Verificar limpieza tras éxito, fallo y cancelación, sin rechazos tardíos sin gestionar. |
| Verificada | T-14 · Mantener un único envío por invocación                                                                  | FR-08               | AC-14 | Cruzar GET, POST, PUT y DELETE con 503, desconexión y vencimiento. Tras cada rechazo avanzar otro plazo completo. Exigir una llamada al transporte en cada una de las doce combinaciones.                                                                                                                    |

## Pruebas adicionales vinculadas

- **T-01 · Paquete externo.** Ampliar el [consumidor ESM](../../.github/verify-package.sh) sin perder las comprobaciones de 001. Desde el `.tgz` instalado fuera del monorepo, importar el tipo y el predicado. Compilar en modo estricto un caso con `unknown` que permita leer `type`, `message` y, en la rama HTTP, un estado numérico. Exigir diagnósticos con `@ts-expect-error` al consultar `status` fuera de HTTP o propiedades de `data` sin validarla. Ejecutar el consumidor y comprobar que reconoce un rechazo 422 producido por el cliente.
- **T-13 y T-14 · Integración HTTP.** En el mismo archivo de pruebas de 002, usar un servidor local en puerto efímero. Para AC-13, enviar encabezados, dejar el cuerpo abierto y cancelar tras confirmar que Fetch recibió la respuesta. Exigir `ABORT` y observar el cierre de la conexión de esa petición. Para AC-14, responder 503 a un POST ficticio y contar exactamente un registro de entrada. Cerrar el servidor y las conexiones al finalizar cada caso.

## Reproducción

Ejecutar desde la raíz con las versiones de Node y pnpm del repositorio. Para aislar un criterio, sustituir `AC-13` por su identificador en el filtro después de compilar el paquete.

```sh
pnpm install --frozen-lockfile
pnpm --filter @bank/http-client run build
pnpm --filter @bank/http-client exec vitest run test/error-handling.test.ts -t 'AC-13'
pnpm --filter @bank/http-client run test
pnpm check
pnpm build
pnpm -r run test
RUNNER_TEMP=$(mktemp -d) npm_config_cache=$(mktemp -d) bash .github/verify-package.sh
```

## Evidencia de implementación

- **Local.** Node 22.23.1 y pnpm 11.9.0. Pasaron la instalación con lockfile congelado, `pnpm check`, `pnpm build` y `pnpm -r run test`. Pasaron 22 pruebas del cliente (5 de regresión y 17 de 002) y 4 de la API simulada. Los servidores de integración requirieron permiso para escuchar en 127.0.0.1.
- **Paquete externo, T-01.** El script instaló `bank-http-client-0.1.0.tgz` en un directorio temporal con caché npm aislada. Pasaron la compilación estricta, los diagnósticos esperados y el reconocimiento del 422 en ejecución. Se repitió la instalación y la misma verificación con `bank-http-client-0.2.0.tgz` para la entrega. Ambas pasaron.
- **CI.** Consultar **Verify monorepo** y el artefacto `bank-http-client` en la ejecución de GitHub Actions asociada a la PR de entrega.

### Casos superados

- [`[AC-01] identifica las siete categorías y descarta errores ajenos`](../../packages/http-client/test/error-handling.test.ts#L38)
- [`[AC-02] rechaza configuración inválida antes del envío`](../../packages/http-client/test/error-handling.test.ts#L76)
- [`[AC-03] mantiene TypeError para destinos prohibidos`](../../packages/http-client/test/error-handling.test.ts#L92)
- [`[AC-04] aísla fallos de preparación del POST`](../../packages/http-client/test/error-handling.test.ts#L107)
- [`[AC-05] conserva datos de negocio sin exponerlos en el mensaje ni en consola`](../../packages/http-client/test/error-handling.test.ts#L128)
- [`[AC-06] conserva el estado 503 sin JSON utilizable`](../../packages/http-client/test/error-handling.test.ts#L151)
- [`[AC-07] identifica JSON inválido tras una lectura completa`](../../packages/http-client/test/error-handling.test.ts#L169)
- [`[AC-08] conserva respuestas sin contenido y valores JSON falsos`](../../packages/http-client/test/error-handling.test.ts#L182)
- [`[AC-09] distingue interrupción de transporte de fallo de análisis`](../../packages/http-client/test/error-handling.test.ts#L196)
- [`[AC-10] conserva las señales originales y cancela de forma aislada`](../../packages/http-client/test/error-handling.test.ts#L213)
- [`[AC-11] no impone un plazo por defecto`](../../packages/http-client/test/error-handling.test.ts#L240)
- [`[AC-12] prioriza el plazo local sin alterar el global`](../../packages/http-client/test/error-handling.test.ts#L250)
- [`[AC-13] gana el primer evento durante la lectura, incluso con 503`](../../packages/http-client/test/error-handling.test.ts#L285)
- [`[AC-13] elimina escuchas y temporizadores al finalizar`](../../packages/http-client/test/error-handling.test.ts#L318)
- [`[AC-14] realiza un único intento por método y fallo`](../../packages/http-client/test/error-handling.test.ts#L337)
- [`[AC-13] cierra una respuesta HTTP en curso al cancelar`](../../packages/http-client/test/error-handling.test.ts#L383)
- [`[AC-14] el servidor recibe un solo POST fallido`](../../packages/http-client/test/error-handling.test.ts#L417)
