# Plan · Migración de las pruebas a Vitest y TypeScript

[Especificación aprobada](spec.md) · **Plan aprobado** · [Tareas](tasks.md)

## Diseño

### Alternativas y decisiones propuestas

| Decisión      | Alternativas y coste                                                                                                                                                                       | Propuesta                                                                                                                                                                           |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ejecutor      | Mantener `node:test` con TypeScript reduce dependencias, pero deja dos formas de gestionar mocks y relojes en el monorepo. Jest también exigiría migrarlos y validar su configuración ESM. | **Vitest en Node** para ambos proyectos, siguiendo la elección de Cuentas. Evita una tercera herramienta y mantiene la ejecución sin DOM.                                           |
| Configuración | Una configuración global acopla el entorno de las aplicaciones a la librería. Dos configuraciones locales repiten algunas opciones.                                                        | **Configuración local** por proyecto, con importaciones explícitas y sin globales de prueba. Solo el cliente necesita cobertura.                                                    |
| Tipos         | Mezclar pruebas y fuentes en el proyecto que emite declaraciones amplía el contenido potencial de `dist/`.                                                                                 | **Proyecto de tipos separado** por paquete, sin emisión. Se acepta compilar el cliente antes de verificar sus pruebas para poder resolver sus declaraciones desde una copia limpia. |
| Cobertura     | Usar solo porcentajes del ejecutor simplifica el mantenimiento, pero deja sin comprobar la integridad del informe frente al paquete. Medir `src/` cambia la referencia de la 005.          | **V8 sobre el JavaScript de distribución y validación LCOV independiente**. Mantener un único mínimo y adaptar el validador existente a TypeScript.                                 |

### Proyectos y dependencias

En `packages/http-client` y `apps/mock-api`, declarar Vitest y los tipos de Node como dependencias de desarrollo locales. Reutilizar la línea de Vitest de Cuentas (`^4.1.12` en la rama consultada) y los tipos de Node 22 de la Mock API. Solo el cliente incorpora `@vitest/coverage-v8`, en la misma versión resuelta que Vitest. Confirmar compatibilidad con la rama de integración al actualizar `pnpm-lock.yaml`. No añadir Vite, React ni adaptadores de interfaz al contrato del cliente.

Cada `vitest.config.ts` limitará el descubrimiento a `test/**/*.test.ts`. Ejecutar con `vitest run`, sin modo interactivo, sin permitir suites vacías ni casos exclusivos. Mantener los auxiliares y los escenarios que fallan deliberadamente fuera de ese patrón. Las aplicaciones conservan sus configuraciones. La raíz mantiene la coordinación por pnpm.

### Comprobación de tipos y resolución del cliente

Cada `tsconfig.test.json` extenderá la [base estricta](../../tsconfig.base.json) con `noEmit`, tipos de Node e importaciones con extensión `.ts` para los auxiliares ejecutados directamente por Node. Incluir pruebas, auxiliares, configuración y scripts de prueba. Conservar los proyectos de producción limitados a `src/`.

El `typecheck` del cliente compilará primero con su configuración de producción y después ejecutará `tsc -p tsconfig.test.json`. La Mock API comprobará fuentes y pruebas sin emitir. Así funciona `pnpm check` antes de `pnpm build` en CI. El coste es repetir una compilación pequeña. Evitar escrituras concurrentes en el mismo `dist/` al integrar otras ramas.

Las pruebas importarán `@bank/http-client` por nombre. Comprobar que la resolución apunta a `dist/index.js` y sus declaraciones, sin alias a `src/`. Tipar los transportes con el contrato de Fetch, estrechar los errores desde `unknown` y comprobar índices opcionales. Reservar `@ts-expect-error` documentado para entradas deliberadamente incompatibles. No desactivar reglas estrictas para migrar casos negativos.

### Equivalencia y aislamiento

Conservar nombres, identificadores y aserciones de los seis archivos de pruebas de partida, incluidos los casos generados en bucles. Mantener `node:assert/strict` cuando preserve la semántica de igualdad o rechazo. Vitest se encargará de registrar y ejecutar los casos. Sustituir los dobles de Node por `vi.fn` y `vi.spyOn`. Simular únicamente los temporizadores necesarios y restaurar reloj, espías y globales después de cada caso, incluso ante errores. Usar promesas controladas para ordenar respuestas.

En integración, conservar `withApi` con una instancia de `createMockServer` por escenario, datos ficticios, puerto dinámico en `127.0.0.1` y peticiones Fetch reales. La importación del servidor queda limitada a las pruebas. En `finally`, cancelar suscripciones, cerrar conexiones y esperar el cierre. Aplicar la misma limpieza a los servidores de las pruebas aisladas.

Mantener en procesos hijos el fallo intencional de integración y la excepción de un observador sin `reportError`. Usar auxiliares TypeScript comprobados, ejecutados con el Node de `.nvmrc` y `--experimental-strip-types`, con límite de tiempo. El caso padre comprobará salida, causa y estado del proceso. Un bloqueo o un error de importación no cuentan como fallo esperado. Solo Vitest descubrirá y ejecutará las suites.

### Cobertura y controles de calidad

El comando completo del cliente compilará y ejecutará juntas las pruebas unitarias, de integración y de calidad. Exigir casos ejecutados en cada grupo mediante el resultado por archivo de Vitest, para detectar una suite ausente aunque otras pasen. El comando selectivo de unitarias se limitará a los archivos directamente bajo `test/` y el de integración a `test/integration/`.

Configurar [la cobertura de Vitest](https://vitest.dev/config/coverage) con V8, inclusión explícita de `dist/**/*.js` y salidas de texto y LCOV en un directorio temporal nuevo. Comprobar la inclusión de archivos sin ejecutar. No remapear a fuentes TypeScript. Migrar a TypeScript el coordinador y el validador de `scripts/`. Propagar cualquier error del ejecutor o del informe y limpiar el directorio temporal incluso si falla la validación.

Comparar las rutas normalizadas de LCOV con el inventario recursivo de JavaScript compilado desde la raíz del paquete. Rechazar inventarios vacíos, módulos ausentes, duplicados o ajenos y registros truncados o con contadores inválidos. Para cada métrica, sumar aciertos y totales antes de comparar `aciertos × 100 >= total × 95`. Mostrar el resultado por módulo y agregado. Un módulo sin ejecutar debe figurar con sus contadores, nunca desaparecer.

Si V8 cambia los porcentajes respecto de la medición anterior, comparar módulos y ramas concretas. Corregir la medición o cubrir los casos faltantes. Mantener el umbral y el inventario de la [005](../005-http-client-integration/spec.md).

## Contrato y compatibilidad

Se mantiene `@bank/http-client` 0.3.0 en la base revisada, sin publicación ni cambio SemVer por esta migración. Se conservan `exports["."]`, ESM, `dist/index.d.ts`, las firmas de `createHttpClient`, `isHttpClientError`, los métodos HTTP y los recursos, con los mismos errores, plazos y efectos de red. La Mock API mantiene sus rutas, respuestas y comandos de arranque. Los consumidores no requieren cambios.

Actualizar la guía raíz y las instrucciones vigentes que invoquen archivos `.mjs` o `node --test`. Conservar la evidencia histórica con su revisión de origen. Mantener los nombres de los scripts públicos de desarrollo y documentar el filtro por nombre para reproducir un caso. No modificar el flujo de publicación ni el alcance de los microfrontends.

## Verificación

### Ejecución desde la raíz

Usar Node 22.23.1 y pnpm 11.9.0 según la revisión de partida. Ejecutar en una copia limpia, sin depender de un `dist/` anterior.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm --filter @bank/http-client run test:client
pnpm --filter @bank/http-client run test:integration
pnpm --filter @bank/http-client run test:coverage
pnpm --filter @bank/mock-api run test
pnpm -r run test
RUNNER_TEMP="$(mktemp -d)" bash .github/verify-package.sh
```

### Evidencia prevista

| Criterios | Comprobación y resultado esperado                                                                                                                                                                                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-01     | Antes de migrar, registrar por archivo los nombres y escenarios ejecutados, incluidos los parametrizados. Contrastar con la salida detallada de Vitest y revisar las aserciones. Identificar cualquier omisión aunque coincida el total.                                                                                             |
| AC-02     | Introducir y retirar por separado un error de asignación en una prueba y un auxiliar de cada proyecto. Confirmar el diagnóstico de TypeScript en `pnpm check` y repetir sin errores.                                                                                                                                                 |
| AC-03     | Ejecutar cancelación, plazo y respuestas desordenadas individualmente y en conjunto. Comprobar la primera causa, el estado vigente y la restauración del reloj y los espías.                                                                                                                                                         |
| AC-04     | Con el puerto 3001 ocupado, repetir dos veces la integración de la 005. Confirmar el fallo deliberado en el hijo, el rechazo posterior por red, la ausencia de nuevas notificaciones y la liberación del puerto dinámico.                                                                                                            |
| AC-05     | En una copia temporal, incluir un módulo compilado sin importar y localizarlo en ambos informes. Probar por separado 95 000 y 94 999 aciertos de 100 000 para líneas, funciones y ramas, con las otras métricas al 100 %. Solo el primer valor cumple.                                                                               |
| AC-06     | Inyectar informes ausentes, vacíos, truncados, con módulos omitidos, ajenos o duplicados, contadores incompletos o aciertos superiores al total. Comprobar diagnóstico y salida fallida en cada control.                                                                                                                             |
| AC-07     | Ampliar [la verificación externa](../../.github/verify-package.sh) para inspeccionar el contenido del tarball y las dependencias instaladas. Confirmar ausencia de pruebas, configuración y Vitest. Conservar la compilación de ejemplos, los rechazos de tipos y la ejecución ESM fuera del workspace.                              |
| AC-08     | Contrastar las ejecuciones selectivas con la completa. En copias temporales provocar una aserción fallida, retirar un grupo entero y simular cobertura insuficiente. Verificar salidas distintas de cero. Conservar el orden de [Verify monorepo](../../.github/workflows/ci.yml) y revisar su resultado y artefacto cuando haya PR. |

Estas comprobaciones corresponden a la implementación.
