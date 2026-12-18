# Tareas · 009 · Migración de las pruebas a Vitest y TypeScript

[Especificación aprobada](spec.md) · [Plan aprobado](plan.md)

**T-01 a T-13 verificadas en local.** T-14 pendiente de GitHub Actions. La [evidencia local](#evidencia-local) corresponde a los cambios de la 009 sobre `8093a3f` en `codex/009-vitest-typescript`, con Node 22.23.1 y pnpm 11.9.0.

## Preparación y tipos

Se registró T-01 antes de modificar dependencias o pruebas. La base de integración añade Cuentas respecto de `3b1f7f0`. Sus siete pruebas se ejecutan también en la verificación completa.

| Estado     | Tarea                                                                                                                                                                                | FR           | AC           | Prueba o evidencia esperada                                                                                                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verificada | T-01 · Inventariar las seis suites y los auxiliares de partida.                                                                                                                      | FR-01        | AC-01        | Ejecutar [P1](#p1--equivalencia) antes de migrar. Guardar casos por archivo, identificadores, variantes parametrizadas, aserciones y fallos previos.                                                                |
| Verificada | T-02 · Declarar Vitest y tipos de Node en ambos proyectos, añadir el proveedor V8 solo al cliente y actualizar el lockfile. Configurar descubrimiento local en Node.                 | FR-01, FR-06 | AC-01, AC-08 | En una copia limpia ejecutar `pnpm install --frozen-lockfile` y `pnpm -r list vitest @vitest/coverage-v8 --depth 0`. Confirmar versiones coincidentes en el cliente y ejecutar [P1](#p1--equivalencia) tras migrar. |
| Verificada | T-03 · Crear los dos `tsconfig.test.json` estrictos sin emisión, incluir auxiliares, configuración y scripts. Preparar las declaraciones del cliente antes de comprobar sus pruebas. | FR-02        | AC-02, AC-07 | Ejecutar [P2](#p2--tipos) sin compilación previa. Verificar en T-12 que el paquete sigue excluyendo los archivos de prueba.                                                                                         |

## Migración de escenarios

Tras T-02 y T-03, migrar cada grupo conservando los nombres y criterios originales. Las rutas de destino son relativas al proyecto indicado. Mantener la comprobación de equivalencia abierta hasta completar también las pruebas de calidad.

| Estado     | Tarea                                                                                                                                          | FR           | AC           | Prueba o evidencia esperada                                                                                                                                                                                                        |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verificada | T-04 · Migrar `test/client.test.ts` y `test/error-handling.test.ts` del cliente. Tipar Fetch, sustituir los dobles y restaurar reloj y espías. | FR-01, FR-03 | AC-01, AC-03 | Con `test:client` comprobar rutas, encabezados, métodos, rechazos sin envío, categorías de error y ausencia de reintentos. Repetir los casos de plazo y cancelación según [P3](#p3--aislamiento).                                  |
| Verificada | T-05 · Migrar `test/resource.test.ts` y extraer el caso sin `reportError` a un auxiliar TypeScript aislado.                                    | FR-01, FR-03 | AC-01, AC-03 | Ejecutar [P3](#p3--aislamiento). Comprobar también que el hijo termina con código 0 y escribe en orden `observer` y `1`.                                                                                                           |
| Verificada | T-06 · Migrar `apps/mock-api/test/server.test.ts` y su auxiliar de arranque y cierre.                                                          | FR-01, FR-03 | AC-01, AC-04 | Ejecutar dos veces `pnpm --filter @bank/mock-api run test`. Verificar listados, detalles, saldos en ambas monedas, entradas inválidas y simulaciones sin efectos persistentes. Ambas ejecuciones terminan sin servidores abiertos. |
| Verificada | T-07 · Migrar `test/integration/mock-api.test.ts` y `with-api.ts` del cliente con Fetch real y puerto dinámico por caso.                       | FR-01, FR-03 | AC-01, AC-04 | Aplicar [P4](#p4--integración-http). Verificar los seis criterios de integración de la 005 con la entrada pública compilada.                                                                                                       |
| Verificada | T-08 · Migrar `test/integration/failing-case.ts` y la prueba padre de cierre ante errores.                                                     | FR-03        | AC-04        | En [P4](#p4--integración-http), verificar la causa, el rechazo posterior por red, el fin de las notificaciones y la reutilización del puerto.                                                                                      |

## Cobertura, distribución y entrega

| Estado     | Tarea                                                                                                                                                                     | FR                  | AC                  | Prueba o evidencia esperada                                                                                                                                                                                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verificada | T-09 · Migrar el coordinador a `scripts/test-coverage.ts`. Generar texto y LCOV con V8 para todo `dist/**/*.js` y limpiar temporales al salir.                            | FR-04               | AC-05               | Ejecutar [P5](#p5--cobertura). Comparar ambos informes con el inventario recursivo, incluido el módulo sin ejecutar. Comprobar limpieza tras éxito y fallo.                                                                                                                                             |
| Verificada | T-10 · Migrar `scripts/coverage.ts` y `test/quality/coverage.test.ts`. Validar inventario, registros y umbral agregado con contadores enteros.                            | FR-01, FR-04, FR-06 | AC-01, AC-05, AC-06 | Ejecutar los controles de [P5](#p5--cobertura). Confirmar rechazo específico para cada informe inválido y éxito en el límite exacto.                                                                                                                                                                    |
| Verificada | T-11 · Conectar los scripts selectivos y completos. Detectar grupos vacíos, casos exclusivos y fallos del ejecutor. Retirar las suites antiguas tras comparar resultados. | FR-01, FR-06        | AC-01, AC-08        | Cerrar [P1](#p1--equivalencia) y repetir [P6](#p6--ejecución-y-ci). Ningún grupo ausente puede quedar oculto por los demás.                                                                                                                                                                             |
| Verificada | T-12 · Ampliar [la verificación del paquete](../../.github/verify-package.sh) sin cambiar sus exportaciones ni versión.                                                   | FR-02, FR-05        | AC-07               | Ejecutar `RUNNER_TEMP="$(mktemp -d)" bash .github/verify-package.sh`. Inspeccionar el tarball y el árbol instalado fuera del workspace. No se incluyen suites, auxiliares, configuración ni dependencias instaladas de Vitest. Pasan los ejemplos, los controles negativos de tipos y la ejecución ESM. |
| Verificada | T-13 · Actualizar las instrucciones vigentes, los filtros por nombre y los enlaces a los casos migrados. Conservar la revisión de la evidencia histórica.                 | FR-06               | AC-08               | Desde una copia limpia seguir la guía sin pasos implícitos. Reproducir un caso por nombre y ejecutar [P6](#p6--ejecución-y-ci) en local.                                                                                                                                                                |
| Pendiente  | T-14 · Verificar la integración en [Verify monorepo](../../.github/workflows/ci.yml) cuando haya PR.                                                                      | FR-05, FR-06        | AC-07, AC-08        | Registrar enlace, SHA, resultado del consumo externo y artefacto según [P6](#p6--ejecución-y-ci). Mantener pendiente hasta disponer de evidencia remota.                                                                                                                                                |

## Pruebas reproducibles

Ejecutar desde la raíz con Node de `.nvmrc` y pnpm de `package.json`. Realizar los controles que alteran archivos en copias temporales independientes y repetir después con la versión intacta.

### P1 · Equivalencia

Antes de migrar, ejecutar los siguientes comandos y conservar la salida por archivo.

```sh
pnpm install --frozen-lockfile
pnpm --filter @bank/http-client run test:coverage
pnpm --filter @bank/mock-api run test
```

Después de compilar el cliente, ejecutar `pnpm --filter @bank/http-client exec vitest run --reporter=verbose` y repetir con `@bank/mock-api`. Comparar por archivo y nombre los grupos cliente, errores, recursos, integración, calidad y servidor. Revisar las aserciones de cada variante, identificar casos nuevos y exigir cero omisiones. Un total idéntico por sí solo no acredita equivalencia.

### P2 · Tipos

Ejecutar `pnpm check` en una instalación limpia antes del build explícito. Introducir por separado `export const invalidProbe: number = 'texto'` en una prueba y un auxiliar de cada proyecto. En los cuatro intentos exigir que TypeScript identifique el archivo y el error de asignación. Retirar cada cambio antes del siguiente y confirmar que la comprobación final pasa.

### P3 · Aislamiento

Tras compilar el cliente, ejecutar por separado `pnpm --filter @bank/http-client exec vitest run test/error-handling.test.ts` y el equivalente para `test/resource.test.ts`. Repetir juntos con `pnpm --filter @bank/http-client run test:client`. Invertir el orden entre plazo y cancelación y resolver dos lecturas en orden inverso. Deben prevalecer la primera causa y la lectura vigente. Un caso posterior debe observar reloj real, espías restaurados y globales intactos.

### P4 · Integración HTTP

Conservar el servicio del puerto 3001 si existe. Si está libre, reservarlo en otra terminal con `node -e "require('node:net').createServer().listen(3001,'127.0.0.1')"` y detener solo esa reserva al terminar. Ejecutar dos veces `pnpm --filter @bank/http-client run test:integration`. Contrastar los resultados con [005 AC-01 a AC-06](../005-http-client-integration/spec.md), incluido el registro único y la recuperación. Confirmar que el puerto 3001 sigue ocupado.

El proceso hijo debe salir con código 1 y el mensaje `intentional teardown check`. Tras el cierre, la nueva ejecución debe rechazar con `NETWORK` sin nuevas notificaciones. El padre vuelve a escuchar en el puerto liberado. Un bloqueo, una señal o un error de importación deben hacer fallar la prueba padre.

### P5 · Cobertura

Ejecutar `pnpm --filter @bank/http-client run test:coverage` y conservar porcentajes por módulo y globales. En una copia temporal añadir a `packages/http-client/src/` un módulo anidado con una función exportada sin importar. Comprobar su presencia sin ejecuciones en texto y LCOV antes de limpiar los temporales. Excluir pruebas, aplicaciones y dependencias. Evaluar por separado cualquier caída del porcentaje.

En `test/quality/coverage.test.ts`, generar informes de control y ejecutar `pnpm --filter @bank/http-client exec vitest run test/quality/coverage.test.ts` tras el build. Para cada métrica, con las otras dos al 100 %, admitir 95 000 de 100 000 y rechazar 94 999. Incluir un caso con dos módulos de tamaños distintos para comprobar la suma de contadores. Probar inventario vacío, informe ausente, vacío o truncado, módulo omitido, inesperado o duplicado y contadores ausentes, repetidos, inválidos o superiores al total. Cada rechazo debe identificar el motivo. El proceso que valida el informe defectuoso debe fallar y la prueba que comprueba ese rechazo debe pasar.

### P6 · Ejecución y CI

Seguir la [secuencia del plan](plan.md#ejecución-desde-la-raíz). Confirmar que cada comando selectivo ejecuta solo su grupo y que la cobertura reúne unitarias, integración y calidad. En controles separados, provocar una aserción fallida, retirar cada grupo por turno, marcar un caso exclusivo y forzar cobertura inferior al mínimo. Exigir salida distinta de cero de `pnpm -r run test` en cada control. Repetir sin alteraciones.

Cuando exista una PR, comprobar en el mismo commit la instalación, `pnpm check`, `pnpm build`, las pruebas recursivas, el consumidor externo y el artefacto `bank-http-client`. Registrar cualquier diferencia entre los resultados locales y remotos.

## Evidencia local

### T-01 a T-08 y T-11 · Inventario y ejecución

Se compararon los nombres y el número de apariciones en la salida inicial de Node y en la salida detallada de Vitest de P1. Se conservaron los 57 casos y se añadieron 10. No hubo omisiones. Los identificadores corresponden a las especificaciones originales.

| Archivo migrado                                                             | Antes | Después |
| --------------------------------------------------------------------------- | ----: | ------: |
| [Cliente](../../packages/http-client/test/client.test.ts)                   |     5 |       5 |
| [Errores](../../packages/http-client/test/error-handling.test.ts)           |    17 |      19 |
| [Recursos](../../packages/http-client/test/resource.test.ts)                |    19 |      22 |
| [Integración](../../packages/http-client/test/integration/mock-api.test.ts) |     7 |       7 |
| [Calidad](../../packages/http-client/test/quality/coverage.test.ts)         |     5 |      10 |
| [Servidor](../../apps/mock-api/test/server.test.ts)                         |     4 |       4 |

- **T-02 y T-03.** Instalación limpia con lockfile congelado, Vitest 4.1.12 en los dos proyectos y proveedor V8 4.1.12 declarado solo en el cliente. En P2, `pnpm check` detectó TS2322 por separado en `client.test.ts`, `integration/with-api.ts`, `server.test.ts` y `start.ts`. Sin la asignación inválida pasó antes del build explícito.
- **T-04 y T-05.** Pasaron las suites aisladas y combinadas. Se comprobó la primera causa al cancelar, el orden de respuestas y la restauración de reloj, espías y globales. Se añadieron casos de inspección de un objeto revocado, dos ejecuciones anidadas y conservación de la excepción original en una microtarea. El [proceso aislado](../../packages/http-client/test/observer.ts) conservó la salida esperada.
- **T-06 a T-08.** Dos ejecuciones de la Mock API y dos de integración con 3001 reservado pasaron sin interferir con la reserva. La prueba padre confirmó la salida 1 del [fallo deliberado](../../packages/http-client/test/integration/failing-case.ts), su diagnóstico y la reutilización del puerto. La limpieza se ejecuta en [withApi](../../packages/http-client/test/integration/with-api.ts).

### T-09 a T-11 · Cobertura y controles negativos

La primera medición con V8 dio 93 de 98 ramas y falló el mínimo. Tras ampliar los casos de recursos, [la ejecución completa](../../packages/http-client/scripts/test-coverage.ts) informó **99,29 % de líneas (140/141), 96,93 % de ramas (95/98) y 100 % de funciones (30/30)**. Se incluyeron los cuatro módulos de distribución. El [validador LCOV](../../packages/http-client/scripts/coverage.ts) mantuvo el 95 % por métrica.

Los controles de P5 aceptaron el límite exacto y rechazaron 94,999 % e informes inválidos. En una copia temporal, `dist/nested/unused.js` apareció con cero líneas cubiertas y redujo el conjunto a 140/162 líneas. La ejecución falló con el diagnóstico del mínimo. No quedaron directorios temporales de cobertura.

En P6, `pnpm -r run test` terminó con código 1 al retirar por separado las unitarias, integración, calidad o la suite del servidor. También falló al introducir `.only`, una aserción fallida y el módulo sin cobertura.

### T-12 a T-14 · Entrega

- **T-12.** El [verificador externo](../../.github/verify-package.sh) instaló `bank-http-client-0.3.0.tgz` fuera del monorepo con caché temporal de npm. Pasaron la inspección del tarball, el árbol de dependencias, los controles de tipos y el consumidor ESM, sin Vitest instalado.
- **T-13.** Se actualizaron la [guía raíz](../../README.md), la [guía del cliente](../../packages/http-client/README.md) y las referencias de pruebas de 001, 002, 003 y 005. El filtro `AC-13` ejecutó tres casos. Pasaron `pnpm check`, `pnpm build` y `pnpm -r run test` con 63 pruebas del cliente, 4 del servidor y 7 de Cuentas.
- **T-14.** Tras integrar `main` en `4c56287`, se regeneró el lockfile y se repitieron la instalación congelada, las comprobaciones, el build, las 84 pruebas (incluidas 10 de Movimientos) y el consumo externo con éxito. La evidencia remota de **Verify monorepo** y del artefacto se registra en la [PR #14](https://github.com/jitrodriguez/bank-frontend-platform/pull/14).
