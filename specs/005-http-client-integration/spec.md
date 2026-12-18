# 005 · Calidad del cliente HTTP e integración con la Mock API

**Especificación aprobada** · [Plan aprobado](plan.md) · [Tareas](tasks.md)

## Objetivo y alcance

Los desarrolladores deben poder comprobar desde la raíz del repositorio que el [cliente HTTP](../001-http-client/spec.md), sus [errores tipados](../002-error-handling/spec.md) y el [estado por recurso](../003-resource-state/spec.md) funcionan juntos al consumir la [Mock API del monorepo](../../apps/mock-api/src/server.ts) por HTTP local. La misma verificación debe ejecutarse en GitHub Actions.

Se mantienen las pruebas unitarias y de integración existentes y la instalación externa del paquete. La nueva cobertura funcional se centra en consultas, registro y recuperación tras fallos. Los casos que requieren controlar con precisión el orden de las respuestas o el reloj siguen en las pruebas aisladas.

Quedan fuera los cambios de contrato, las dependencias de producción entre la librería y la aplicación, las pruebas de interfaz del shell y los microfrontends, las pruebas de rendimiento y la cobertura global de las aplicaciones.

### Situación de partida y decisión aprobada

En `35105cb`, con Node 22.23.1, pasaron las 41 pruebas existentes del cliente. La medición local del JavaScript distribuible de `@bank/http-client` dio **99,25 % de líneas, 97,86 % de ramas y 100 % de funciones**. Incluyó `errors.js`, `index.js`, `resource.js` y `transport.js`. Es una referencia previa a la integración con la Mock API.

**D1 · Política de cobertura (B, aprobada).** Se exige al menos un 95 % agregado en cada métrica, tanto localmente como en CI. El margen respecto de la medición actual permite cambios pequeños y evita que una métrica alta oculte otra baja.

## Requisitos funcionales

- **FR-01** — La suite debe consumir la API pública del paquete compilado y comunicarse con el servidor real de `apps/mock-api` por HTTP local, sin respuestas sustituidas, servicios externos, puertos fijos ni preparación manual. Cada escenario debe partir de datos ficticios independientes y liberar sus recursos incluso si falla.
- **FR-02** — Las consultas directas y por recurso deben devolver datos coherentes de cuentas y movimientos. Una lista vacía es un éxito y debe reemplazar los datos previos.
- **FR-03** — Un registro confirmado debe poder comprobarse en el detalle, en la lista y en el saldo de la cuenta correspondiente. La escritura y el refresco deben mantener estados independientes. Un refresco fallido debe poder reintentarse sin repetir la escritura.
- **FR-04** — Los fallos HTTP deben conservar estado, código del servidor e identidad del error entre rechazo y recurso. Un registro inválido debe dejar intactos los movimientos y saldos. Una ejecución posterior válida debe poder recuperarse.
- **FR-05** — La verificación debe mostrar líneas, ramas y funciones por módulo y en conjunto para todo el código ejecutable distribuido del cliente. Debe excluir pruebas, aplicaciones y dependencias externas. Una medición ausente, incompleta o inferior al mínimo acordado debe fallar.
- **FR-06** — La guía para desarrolladores debe explicar qué cubre cada suite, cómo ejecutarla desde la raíz, cómo interpretar la cobertura y cómo reproducir un fallo de CI. **Verify monorepo** debe incluir las pruebas nuevas y la cobertura y conservar la comprobación del paquete instalado.

## Criterios de aceptación

### AC-01 · Aislamiento y cierre (FR-01)

- **Given** — Un entorno sin servidor iniciado manualmente, con el puerto habitual 3001 ocupado.
- **When** — Se ejecuta la integración dos veces y se comprueba por separado el cierre tras una aserción fallida.
- **Then** — Ambas ejecuciones normales pasan con datos iniciales idénticos. El caso fallido conserva su error y termina sin dejar servidores ni conexiones abiertos. El proceso que ya usaba 3001 sigue intacto.

### AC-02 · Datos reales de prueba y lista vacía (FR-01, FR-02)

- **Given** — Una instancia nueva de la Mock API con base `/api`.
- **When** — Se consulta `/accounts` directamente y por recurso, se lee `/accounts/acc-1` y se vuelve a ejecutar el recurso con `?empty=true`.
- **Then** — Ambas listas iniciales coinciden. El detalle coincide con la cuenta de la lista y muestra 125000 centavos en PEN. La última ejecución publica `[]`, sin carga ni error.

### AC-03 · Registro y consulta del movimiento (FR-02, FR-03)

- **Given** — Se conocen las cuentas y la lista inicial de movimientos. Hay recursos separados para consultar y registrar.
- **When** — Se registra un crédito de 15000 centavos para `acc-1` con concepto ficticio, se consulta por el identificador devuelto y se refrescan listas y saldos.
- **Then** — El detalle coincide con el resultado del POST. La lista contiene exactamente un elemento adicional con ese identificador. El saldo de `acc-1` pasa de 125000 a 140000 centavos y el de `acc-2` permanece igual.

### AC-04 · Refresco fallido tras un registro confirmado (FR-03, FR-04)

- **Given** — El listado conserva su última lectura correcta y el registro acaba de confirmar un crédito de 15000 centavos para `acc-1`.
- **When** — El consumidor refresca con `/movements?error=true` y después solicita solo `/movements`.
- **Then** — El primer refresco conserva la lista anterior y publica el mismo error del rechazo, de tipo `HTTP`, estado 500 y código `SIMULATED_ERROR`. El registro mantiene el movimiento confirmado sin error. Tras el segundo GET la lista queda sin error e incluye el nuevo movimiento una vez. El servidor recibió un único POST y el saldo aumentó una sola vez.

### AC-05 · Escritura inválida (FR-03, FR-04)

- **Given** — Se conocen la lista y los saldos iniciales.
- **When** — Se intenta registrar en `acc-1` un crédito de importe cero con el resto de campos válidos y se repiten las consultas.
- **Then** — El rechazo es reconocible con `isHttpClientError` y coincide por identidad con el error del recurso. Tiene tipo `HTTP`, estado 400 y código `INVALID_AMOUNT`. La carga termina y tanto la lista como los saldos permanecen intactos.

### AC-06 · Recuperación tras un detalle inexistente (FR-04)

- **Given** — Un recurso de detalle de cuenta sin datos.
- **When** — Se consulta `/accounts/inexistente` y después `/accounts/acc-1` en la misma instancia.
- **Then** — La primera ejecución publica el mismo error que recibe el consumidor, con estado 404 y código `ACCOUNT_NOT_FOUND`. La siguiente limpia el error al comenzar y termina con los datos de `acc-1`, sin carga ni error.

### AC-07 · Cobertura medible y exigible (FR-05)

- **Given** — El paquete compilado y la suite completa del cliente, incluida la integración.
- **When** — Se ejecuta la comprobación de cobertura y, en controles negativos separados, se omite un módulo o se exige un mínimo superior al resultado de una métrica.
- **Then** — El informe identifica cada módulo, incluidos los que no se ejecutaron, y muestra los tres porcentajes globales. Con el umbral aprobado, un 95 % cumple y cualquier valor inferior falla en esa métrica. Cada control negativo termina con error e identifica el motivo.

### AC-08 · Reproducción local y en CI (FR-01, FR-05, FR-06)

- **Given** — Una copia limpia del repositorio con las versiones indicadas de Node y pnpm.
- **When** — Un desarrollador sigue la guía para ejecutar por separado las pruebas del cliente, la integración y la cobertura, y se ejecuta **Verify monorepo** en la PR.
- **Then** — Los comandos funcionan sin iniciar la Mock API a mano. Los resultados distinguen los casos de integración y muestran la cobertura. En CI, una prueba fallida o una cobertura insuficiente impide obtener un resultado satisfactorio. La ejecución correcta también confirma el consumo externo del paquete.
