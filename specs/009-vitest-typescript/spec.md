# 009 · Migración de las pruebas a Vitest y TypeScript

**Especificación aprobada** · [Plan aprobado](plan.md) · [Tareas](tasks.md)

## Objetivo y alcance

Quienes mantienen `@bank/http-client` y `@bank/mock-api` deben poder ejecutar sus pruebas con Vitest y detectar errores de tipos antes de integrar cambios. Los equipos que instalan la librería deben seguir recibiendo el mismo contrato y poder usarla sin instalar herramientas de prueba.

En la revisión de partida `3b1f7f0`, ambos proyectos usan `node:test` y archivos `.mjs`. La migración incluye las pruebas unitarias, de integración y de cobertura, sus auxiliares y los comandos y guías que permiten reproducirlas. Se conservan los compromisos de [calidad e integración de la 005](../005-http-client-integration/spec.md).

Quedan fuera los cambios de API, lógica de producción y versión del paquete, la migración de los microfrontends y el Shell, la incorporación de Playwright o SonarQube y la conversión de scripts ajenos a las pruebas.

## Requisitos funcionales

- **FR-01** — Ejecutar las suites de ambos proyectos con Vitest en Node. Conservar los escenarios, las comprobaciones y las referencias a criterios de aceptación existentes.
- **FR-02** — Incluir las pruebas y sus auxiliares en la verificación estricta de TypeScript del monorepo, sin incorporarlos a la compilación distribuida.
- **FR-03** — Mantener el control del reloj y el aislamiento de datos, conexiones y servidores, incluso cuando falle una prueba. Probar la integración por HTTP local mediante las exportaciones públicas del cliente compilado.
- **FR-04** — Medir con V8 la cobertura de todo el JavaScript distribuible del cliente. Exigir al menos un 95 % agregado por separado en líneas, ramas y funciones. Rechazar mediciones incompletas.
- **FR-05** — Conservar las exportaciones ESM, las declaraciones de tipos y la instalación externa del paquete sin añadir dependencias de prueba en tiempo de ejecución.
- **FR-06** — Mantener los comandos de ejecución selectiva y completa, documentar su uso desde la raíz y exigir las mismas comprobaciones en **Verify monorepo**.

## Criterios de aceptación

### AC-01 · Equivalencia de las pruebas (FR-01)

- **Given** — El inventario previo de escenarios del cliente, errores, recursos, Mock API, integración y validación de cobertura.
- **When** — Se comparan los casos ejecutados por Vitest con el inventario y los criterios originales.
- **Then** — Cada caso tiene una prueba equivalente en TypeScript con sus aserciones e identificadores originales cuando existan. Ningún caso queda omitido ni depende de ejecutar en paralelo la antigua suite de Node.

### AC-02 · Errores de tipos en pruebas y auxiliares (FR-02)

- **Given** — Una prueba válida y un auxiliar válido en cada proyecto.
- **When** — Se introduce por separado una asignación de texto a una variable numérica en cada archivo y se ejecuta `pnpm check`.
- **Then** — TypeScript señala el archivo y la incompatibilidad en cada intento, incluso si la prueba podría ejecutarse. Al retirar los errores, la comprobación pasa.

### AC-03 · Reloj y concurrencia (FR-01, FR-03)

- **Given** — Los escenarios de cancelación y plazo de la [002](../002-error-handling/spec.md) y respuestas fuera de orden de la [003](../003-resource-state/spec.md).
- **When** — Se controla el orden de los eventos y se repiten los casos aislados y junto al resto de la suite.
- **Then** — Se conserva la causa del primer evento, una respuesta obsoleta no sustituye a la vigente y la siguiente prueba comienza sin relojes ni simulaciones heredados.

### AC-04 · Integración y limpieza tras un fallo (FR-03)

- **Given** — El puerto 3001 ocupado y ninguna Mock API preparada a mano.
- **When** — Se ejecutan dos veces los escenarios AC-01 a AC-06 de la 005 y, por separado, se provoca una aserción fallida con el servidor abierto.
- **Then** — El paquete compilado realiza peticiones HTTP reales contra datos ficticios independientes. Se conservan los resultados de la 005. El fallo devuelve un código distinto de cero, identifica la aserción y libera conexiones y servidor sin afectar al proceso del puerto 3001.

### AC-05 · Alcance y límite de cobertura (FR-04)

- **Given** — El inventario de módulos de `dist/`, incluido un módulo sin ejecutar, y mediciones de control con 95 % y 94,999 % para cada métrica por separado.
- **When** — Se genera el informe completo y se evalúan los controles con las otras dos métricas por encima del mínimo.
- **Then** — El informe muestra resultados por módulo y globales, incluye los módulos sin ejecutar y excluye aplicaciones, dependencias y pruebas. El 95 % cumple y el 94,999 % falla antes de redondear, aunque las demás métricas alcancen el 100 %.

### AC-06 · Informe inválido (FR-04, FR-06)

- **Given** — Controles separados con informe ausente, vacío o truncado, un módulo omitido, inesperado o duplicado y contadores inválidos.
- **When** — Se comprueba cada informe.
- **Then** — Cada control termina con error e identifica la causa, aunque los datos restantes superen el umbral.

### AC-07 · Consumo externo (FR-02, FR-05)

- **Given** — El paquete generado tras la migración y un consumidor ESM fuera del monorepo sin Vitest instalado.
- **When** — Se instala el archivo `.tgz`, se comprueban los tipos y se ejecutan los casos de consumo externo existentes.
- **Then** — Las importaciones públicas funcionan, los usos inválidos siguen rechazándose y el paquete no distribuye pruebas, auxiliares ni configuración de Vitest. El consumidor no necesita instalar dependencias de testing.

### AC-08 · Ejecución selectiva y CI (FR-01, FR-06)

- **Given** — Una instalación limpia con las versiones de Node y pnpm del repositorio y `pnpm install --frozen-lockfile`.
- **When** — Se siguen las instrucciones de la guía para ejecutar `test:client`, `test:integration` y `test:coverage` del cliente y `test` de la Mock API. Después se ejecutan `pnpm check`, `pnpm build` y `pnpm -r run test`.
- **Then** — Cada comando selectivo ejecuta la suite indicada y termina sin interacción. La ejecución completa incluye ambos proyectos. **Verify monorepo** comprueba también el paquete externo y falla ante errores de tipos, pruebas fallidas, una suite esperada sin pruebas o cobertura insuficiente.
