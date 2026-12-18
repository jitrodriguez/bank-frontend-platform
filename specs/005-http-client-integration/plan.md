# Plan · Calidad del cliente HTTP e integración con la Mock API

[Especificación 005 aprobada](spec.md) · **Plan aprobado** · [Tareas](tasks.md)

## Diseño

La suite de `packages/http-client` ejercitará el mismo JavaScript que se entrega a los consumidores. La integración se ubicará en `test/integration/mock-api.test.mjs`. El único acceso a la aplicación será importar `createMockServer` de [apps/mock-api/src/server.ts](../../apps/mock-api/src/server.ts) desde las pruebas. El cliente se importará por `@bank/http-client`. Se conservarán las 41 pruebas actuales y las pruebas propias de la API.

### Alternativas y decisiones

| Decisión aprobada                                                  | Alternativa                                       | Motivo                                                                                                                             |
| ------------------------------------------------------------------ | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Servidor real en el proceso de prueba, uno por caso                | Arrancar un servicio compartido en el puerto 3001 | Cada escenario dispone de saldos iniciales propios y puede ejecutarse en paralelo o tras un fallo.                                 |
| Fetch real y observación de peticiones en el servidor              | Sustituir Fetch por respuestas programadas        | Se ejercitan ruta, serialización, transporte y lectura del JSON. Se pueden contar escrituras aunque un fallo oculte el resultado.  |
| Cobertura nativa de Node y comprobación del inventario con LCOV    | Incorporar una herramienta de cobertura adicional | La versión fijada ya ofrece límites independientes y dos formatos simultáneos. La comprobación adicional detecta módulos omitidos. |
| Aplicar la cobertura en el comando habitual de pruebas del paquete | Repetir la suite en un segundo paso de CI         | El mismo proceso verifica los tres mínimos, tanto localmente como en **Verify monorepo**.                                          |

### Aislamiento y datos

El auxiliar de pruebas registrará la limpieza antes de abrir el servidor en `127.0.0.1` con puerto `0`. Tras el evento de escucha obtendrá el puerto asignado y creará el cliente con base `http://127.0.0.1:<puerto>/api`. Registrará método y ruta mediante el evento `request`, sin leer el cuerpo ni modificar las respuestas.

Cada prueba esperará sus promesas y liberará sus suscripciones. Al terminar, incluso tras un fallo, se iniciará el cierre del servidor, se cerrarán conexiones pendientes y se esperará el fin del cierre. Si falla el arranque se conservará el error original. Ningún caso dependerá del orden de ejecución, de pausas fijas ni de identificadores o fechas generados previamente.

Los recursos de lectura y registro se crearán por separado. Los importes se compararán en centavos enteros. El detalle se pedirá con el identificador devuelto por el POST. Se usarán los parámetros existentes `empty=true` y `error=true` para provocar respuestas del servidor. Los tiempos límite y las carreras entre respuestas seguirán en la suite aislada.

### Cobertura obligatoria

Un script de pruebas en `packages/http-client/scripts/` ejecutará Node desde la raíz del paquete, con `--experimental-strip-types` para la Mock API y `--experimental-test-coverage` para la medición. Incluirá las suites actuales y la nueva integración. Se limitará la medición a `dist/**/*.js`, sin mapas a fuentes TypeScript, aplicaciones, auxiliares de prueba ni dependencias.

- **D1.** Configurar `--test-coverage-lines=95`, `--test-coverage-branches=95` y `--test-coverage-functions=95`. Cada límite se aplica al total de su métrica. Se mostrarán también porcentajes por archivo, sin imponer un mínimo individual a cada uno.
- **Informe.** Emitir el resumen legible por consola y LCOV en un directorio temporal exclusivo de cada ejecución. Propagar cualquier fallo del proceso de pruebas. Limpiar el informe temporal al finalizar, también en caso de error.
- **Integridad.** Enumerar recursivamente los módulos JavaScript de `dist` tras compilar. Comparar sus rutas normalizadas con los registros `SF` de LCOV. Rechazar inventarios vacíos, informes ausentes, registros incompletos o duplicados, módulos inesperados y archivos sin medir. Para cada módulo omitido mostrar su ruta y el estado «sin cobertura registrada». No aceptar un total calculado sobre un subconjunto.
- **Diagnóstico.** Distinguir una aserción fallida, un porcentaje insuficiente y un informe incompleto. Mostrar la métrica, el porcentaje y el mínimo cuando corresponda. El resultado global debe ser fallido si cualquiera de los controles falla.

## Contrato y compatibilidad

La versión del cliente se mantiene en `0.3.0`. No cambian sus exportaciones, declaraciones, métodos, errores ni efectos observables en producción. La Mock API conserva rutas y datos. Los archivos nuevos de prueba quedan fuera de `dist` y del paquete publicado. No se añaden dependencias de producción ni una dependencia de workspace desde la librería a la aplicación.

El cambio observable para contribuidores es que el comando habitual del cliente exige acceso a localhost y aplica el mínimo de cobertura. Las ejecuciones parciales sirven para diagnóstico y no se juzgan con el umbral de la suite completa.

| Comando desde la raíz                                  | Resultado previsto                                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @bank/http-client run test:client`      | Compila y ejecuta los casos existentes de `test/*.test.mjs`, incluidos los que usan un servidor local propio. |
| `pnpm --filter @bank/http-client run test:integration` | Compila y ejecuta solo `test/integration/*.test.mjs` contra la Mock API.                                      |
| `pnpm --filter @bank/http-client run test:coverage`    | Compila y ejecuta el conjunto completo una vez con informe y controles obligatorios.                          |
| `pnpm --filter @bank/http-client run test`             | Delega en `test:coverage` para mantener el punto de entrada actual.                                           |

El [README del cliente](../../packages/http-client/README.md) explicará la separación de suites, versiones y comandos, puertos locales, interpretación de las métricas y reproducción de fallos. El flujo actual de **Verify monorepo** ya ejecuta `pnpm -r run test`. Se conservarán la instalación externa con `.github/verify-package.sh` y la publicación del artefacto, sin añadir una segunda ejecución de cobertura.

## Verificación

| Criterio | Prueba y resultado esperado                                                                                                                                                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01    | Ejecutar dos veces con 3001 ocupado. Si está libre, reservarlo con un servidor auxiliar. En un proceso aislado provocar una aserción deliberada, comprobar su diagnóstico, la liberación del puerto asignado y la salida del proceso sin forzarla. No cerrar servicios ajenos.                          |
| AC-02    | Comparar listas directa y por recurso, detalle de `acc-1` con 125000 centavos PEN y sustitución por `[]` sin error ni carga.                                                                                                                                                                            |
| AC-03    | Registrar 15000 centavos, consultar el detalle y comprobar un único elemento nuevo, saldo de 140000 en `acc-1` y saldo intacto en `acc-2`.                                                                                                                                                              |
| AC-04    | Tras el POST, provocar 500 con `SIMULATED_ERROR`. Comparar el error por identidad, conservar lista y registro, reintentar solo el GET y comprobar un POST y un solo incremento de saldo.                                                                                                                |
| AC-05    | Registrar importe cero. Comprobar `isHttpClientError`, identidad del rechazo, 400 y `INVALID_AMOUNT`. Volver a leer listas y saldos y compararlos con los originales.                                                                                                                                   |
| AC-06    | Solicitar una cuenta inexistente y luego `acc-1`. Observar 404 y `ACCOUNT_NOT_FOUND`, limpieza del error al iniciar la recuperación y éxito final.                                                                                                                                                      |
| AC-07    | Probar el verificador con informes temporales vacíos, truncados y sin un módulo. Usar una muestra controlada para validar el límite inclusivo del 95 % y el fallo por debajo en cada métrica. Elevar un límite por encima de un valor observado en una ejecución de control y confirmar salida no nula. |
| AC-08    | Reproducir los comandos de la guía desde una copia limpia. Confirmar la propagación de fallos sin subir pruebas rotas. Revisar los resultados de **Verify monorepo** y la instalación externa en la futura PR.                                                                                          |

Para la verificación final, usar Node y pnpm fijados en el repositorio. Ejecutar `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm build`, `pnpm -r run test` y `RUNNER_TEMP="$(mktemp -d)" bash .github/verify-package.sh`. Registrar por separado resultados locales, controles negativos, consumidor externo y CI.

### Evidencia preliminar del plan

Con Node 22.23.1 se comprobó sobre `resource.test.mjs` que los informes de consola y LCOV se generan juntos y enumeran los cuatro módulos actuales. Al exigir el 100 % de ramas en esa ejecución parcial, Node informó del 83,18 % y devolvió código 1. Este ensayo valida el mecanismo. La medición de referencia de la suite completa sigue en la especificación. La nueva integración y sus controles quedan pendientes de implementación.
