# 007 · Movimientos en Vue

Especificación aprobada · [Plan](plan.md) · [Tareas](tasks.md)

## Objetivo y alcance

Una persona puede consultar y registrar movimientos ficticios con Vue y la [API simulada](../../apps/mock-api/README.md), incluso con el Shell y Cuentas apagados. Se mantiene la navegación acordada en 004 Shell Integration y la misma dependencia pública de Cuentas, `@bank/http-client`, con [errores](../002-error-handling/spec.md) y [estado por recurso](../003-resource-state/spec.md).

Actualizar significa reflejar el alta en la vista de destino. Quedan fuera editar o borrar operaciones, ejecutar pagos reales y consultar periódicamente o al recuperar el foco. La prevención de doble envío cubre la interacción con un formulario activo. Garantizar unicidad entre pestañas o tras perder la conexión requeriría soporte adicional del servidor.

## Requisitos funcionales

- **FR-01** — En modo autónomo, ofrecer `/movimientos` como inicio y gestionar el historial propio. Integrado, delegar la navegación al Shell y liberar las suscripciones y lecturas propias al desmontar. Usar las exportaciones públicas del cliente compartido para todas las solicitudes.
- **FR-02** — Listar con `GET /api/movements` en el orden recibido. Mostrar concepto, fecha, moneda e importe con dos decimales y distinguir cargos y abonos sin depender del color. En el detalle integrado de cuenta, mostrar solo coincidencias exactas de `accountId`.
- **FR-03** — Abrir `/movimientos/:movementId` desde el listado o por enlace directo. Consultar `GET /api/movements/:id` y mostrar también la referencia de cuenta y el tipo. Reservar `/movimientos/nuevo` para el registro.
- **FR-04** — En el formulario, ofrecer cuentas de `GET /api/accounts`, indicar la moneda de la seleccionada y exigir tipo, concepto con contenido e importe positivo de hasta dos decimales representable en centavos enteros seguros. Identificar los errores junto a sus campos y admitir teclado.
- **FR-05** — Enviar un único `POST /api/movements` por confirmación válida. Bloquear cualquier nuevo envío mientras se espera, incluido Enter repetido. Mostrar el progreso. Ante rechazo explícito de validación, conservar los campos y permitir corregir. Si el resultado es incierto, avisar y ofrecer consultar el listado antes de intentar otra alta. Nunca repetir el POST automáticamente.
- **FR-06** — Tras un 201, confirmar el registro y volver al listado autónomo o al detalle de la cuenta afectada en el Shell. Mostrar el nuevo movimiento una vez con la lectura inicial de destino. Cuentas es responsable del saldo integrado. Conservar la confirmación si falla la lectura posterior.
- **FR-07** — Distinguir carga, ausencia de resultados, recurso inexistente y fallo recuperable. Comunicar los estados de forma accesible, permitir reintentar solo la lectura fallida e ignorar resultados de vistas abandonadas.

## Criterios de aceptación

### AC-01 · Listado autónomo (FR-01, FR-02)

- **Given** — Solo están activos Vue y la API recién iniciada.
- **When** — Se abre la raíz de la aplicación.
- **Then** — En `/movimientos` aparecen Mercado como cargo de S/ 25.00 y Depósito como abono de US$ 100.00, con sus fechas y en ese orden. No se requiere cargar React ni el Shell.

### AC-02 · Detalle y regreso (FR-01, FR-03)

- **Given** — El listado incluye `mov-1`.
- **When** — Se selecciona Depósito, se recarga `/movimientos/mov-1` y se pulsa Atrás.
- **Then** — El detalle identifica un abono de US$ 100.00 en `acc-2` antes y después de recargar. Atrás recupera el listado.

### AC-03 · Lecturas y recuperación (FR-07)

- **Given** — Se simulan demora y error 500 por separado para lista, detalle y selector de cuentas.
- **When** — Se abre cada vista, se recupera el foco y, tras restablecer la API, se activa «Reintentar».
- **Then** — Se anuncia la espera y luego el error. Recuperar el foco no genera tráfico. El reintento repite únicamente el GET afectado y recupera la vista.

### AC-04 · Vacío y recurso ausente (FR-02, FR-03, FR-07)

- **Given** — El listado devuelve un arreglo vacío y el detalle de `no-existe` devuelve 404.
- **When** — Se visitan las dos rutas.
- **Then** — El listado indica que aún no hay movimientos. El detalle informa que el movimiento no existe y permite volver sin mostrar datos anteriores.

### AC-05 · Validación antes del envío (FR-03, FR-04)

- **Given** — Se abre `/movimientos/nuevo` con las cuentas iniciales.
- **When** — Se intenta registrar con campos ausentes, concepto en blanco o importes cero, negativo o con tres decimales.
- **Then** — Se identifica cada error sin emitir POST. La ruta no se interpreta como un detalle. Si el selector no tiene cuentas, el registro queda inhabilitado y se explica el motivo.

### AC-06 · Registro y doble envío (FR-04, FR-05, FR-06)

- **Given** — Se elige `acc-1`, cargo, Café y 5.50. Se demora la respuesta del servidor.
- **When** — Se confirma con doble clic y se repite el escenario desde el estado inicial con varias pulsaciones de Enter.
- **Then** — En cada escenario se emite un solo POST con `accountId=acc-1`, `type=debit`, `concept=Café` y `amountCents=550`. Se anuncia el envío y se bloquea la confirmación hasta recibir respuesta.

### AC-07 · Actualización autónoma (FR-01, FR-06)

- **Given** — La API confirma el débito de AC-06 con 201.
- **When** — Vue regresa a su listado y después se recarga la página.
- **Then** — Se anuncia el éxito al volver. El primer GET ya muestra Café al inicio una sola vez. Recargar conserva el alta sin emitir otro POST.

### AC-08 · Alta integrada (FR-02, FR-06)

- **Given** — El Shell integra ambos consumidores y la cuenta inicial `acc-1` tiene 125000 centavos.
- **When** — Se confirma el débito de AC-06.
- **Then** — Se abre `/cuentas/acc-1` con la confirmación. Vue muestra Café y Mercado sin Depósito. React muestra 124450 centavos. Cada panel realiza una sola lectura de destino.

### AC-09 · Rechazo y respuesta perdida (FR-05)

- **Given** — Se simulan por separado un rechazo de validación 400 y una desconexión después de que el servidor guarde el movimiento.
- **When** — Se confirma el registro y se observa el resultado.
- **Then** — Ante el 400 se puede corregir el formulario conservando los valores. Ante la desconexión se informa que el resultado es incierto y se puede consultar el listado. Ningún caso confirma éxito ni genera otro POST automáticamente.

### AC-10 · Fallo de lectura después del alta (FR-05, FR-06, FR-07)

- **Given** — El alta recibió 201 y falla el GET del listado de destino.
- **When** — Se restablece la API y se pulsa «Reintentar».
- **Then** — Se mantiene la confirmación, solo se repite el GET y se muestra una única copia del movimiento registrado.

### AC-11 · Cambio de cuenta y desmontaje (FR-01, FR-02, FR-07)

- **Given** — La lectura integrada de `acc-1` está pendiente.
- **When** — El anfitrión desmonta el panel y monta el de `acc-2`. La respuesta antigua llega al final.
- **Then** — La instancia anterior deja de recibir cambios. Solo se muestra Depósito en los datos iniciales, sin movimientos de la cuenta anterior ni un segundo panel.

## Regreso contextual

- **FR-08** — Al abrir una fila, conservar por entrada la ruta del listado, la búsqueda exacta apta para el historial y el desplazamiento vertical. La ruta de cuenta conserva su identificador. El enlace de regreso y Atrás deben recuperar esa entrada. Adelante debe reabrir el mismo detalle. Sin origen válido se ofrece el listado general.
- **FR-09** — El Shell administra el historial integrado y la entrada autónoma de Vue administra el suyo. Restaurar la posición una vez renderizados los resultados filtrados, sin peticiones adicionales, parámetros de URL, almacenamiento local, estado global compartido ni dependencia de React.

- **FR-10** — Guardar solo estado de presentación. Descartar filtros que parezcan incluir credenciales, números bancarios o importes. No guardar respuestas, saldos ni datos del formulario. Mantener los enlaces nativos para abrir en otra pestaña.

### AC-12 · Regreso a una cuenta (FR-08, FR-09)

- **Given** — En `/cuentas/acc-1` hay una búsqueda y suficientes filas para desplazar la página.
- **When** — Se abre una fila y se pulsa «Volver a mi cuenta».
- **Then** — Se recuperan la misma ruta, el texto, la posición y solo los movimientos de acc-1.

### AC-13 · Historial del listado general (FR-08, FR-09)

- **Given** — Se abre un detalle desde una lista general filtrada y desplazada, autónoma o integrada.
- **When** — Se usa «Volver a movimientos», Adelante y Atrás.
- **Then** — Adelante recupera el detalle y ambos regresos conservan el filtro y el desplazamiento en /movimientos, sin duplicar entradas.

### AC-14 · Entrada directa (FR-08, FR-10)

- **Given** — Una URL de detalle sin contexto válido.
- **When** — Se pulsa «Volver a movimientos».
- **Then** — Se abre /movimientos sin filtros, aunque exista una entrada previa ajena. Los estados de otra cuenta, filtros sensibles y posiciones inválidas se descartan.

### AC-15 · Respuesta lenta (FR-09)

- **Given** — El GET del listado tarda en responder durante el regreso.
- **When** — Se renderizan los resultados filtrados.
- **Then** — Se restaura la posición disponible sin GET adicionales. Una vista desmontada no desplaza a su sucesora.
