# 006 · Cuentas en React

Especificación aprobada · [Plan](plan.md) · [Tareas](tasks.md)

## Objetivo y alcance

Una persona puede consultar sus cuentas y abrir el detalle de una de ellas aunque el Shell y Movimientos estén apagados. La aplicación consume la [API simulada](../../apps/mock-api/README.md) mediante las exportaciones públicas de `@bank/http-client`, incluido el [estado por recurso](../003-resource-state/spec.md).

En la vista compuesta de la 004, el Shell coloca el detalle React junto al panel Vue. Cuentas solo consulta cuentas. La cabecera global y la composición corresponden al Shell. Quedan fuera movimientos, transferencias, edición, autenticación y otros productos.

## Requisitos funcionales

- **FR-01** — Permitir la ejecución autónoma de Cuentas y su montaje en un contenedor del Shell. Al desmontar se deben liberar la interfaz y las suscripciones propias sin alterar otros paneles.
- **FR-02** — Mostrar en `/cuentas` el listado «Mis cuentas» obtenido de `GET /api/accounts`. Cada tarjeta enlaza al detalle y presenta nombre, moneda y saldo disponible en unidades con dos decimales a partir de `balanceCents`. Usar únicamente datos ficticios de la API.
- **FR-03** — Resolver `/cuentas/:accountId` con `GET /api/accounts/:id`, incluido el acceso directo y la recarga. Destacar el saldo, identificar la cuenta y ofrecer «Volver a mis cuentas». Evitar confundir la referencia técnica con un número bancario.
- **FR-04** — Usar los recursos y errores de la librería para distinguir carga, lista vacía, cuenta inexistente y fallo recuperable. Permitir reintentar la lectura fallida manualmente. Evitar consultas periódicas o por foco y descartar resultados de selecciones anteriores.
- **FR-05** — Mantener la lectura y navegación por teclado en móvil y escritorio. Usar títulos azul marino, tarjetas blancas, acentos naranjas y foco visible. En el detalle autónomo aprovechar el espacio sin reservar una columna para Vue. En el Shell limitar los estilos al contenedor de Cuentas.

## Criterios de aceptación

### AC-01 · Listado autónomo (FR-01, FR-02)

- **Given** — Solo están disponibles Cuentas y la API con los datos iniciales.
- **When** — Se abre `/cuentas`.
- **Then** — Aparecen Cuenta diaria con S/ 1,250.00 y Ahorros con US$ 850.00. No se solicitan movimientos ni se requiere otro microfrontend.

### AC-02 · Detalle y regreso (FR-02, FR-03)

- **Given** — Se muestra el listado.
- **When** — Se elige Ahorros, se recarga `/cuentas/acc-2` y se usa «Volver a mis cuentas».
- **Then** — El detalle muestra Ahorros y US$ 850.00 antes y después de recargar. El enlace devuelve al listado.

### AC-03 · Carga y lista vacía (FR-04)

- **Given** — Las consultas de lista y detalle responden con demora y en una segunda prueba el listado devuelve un arreglo vacío.
- **When** — Se abre cada vista.
- **Then** — La espera se anuncia de forma accesible. La lista vacía muestra un mensaje específico sin indicar fallo ni inventar cuentas.

### AC-04 · Recuperación manual (FR-04)

- **Given** — La consulta de lista o detalle falla con HTTP 500 y la API vuelve a estar disponible.
- **When** — Se recupera el foco y luego se pulsa «Reintentar».
- **Then** — El aviso permanece hasta el reintento. Solo la acción manual repite la consulta y recupera los datos.

### AC-05 · Cuenta inexistente (FR-03, FR-04)

- **Given** — La API devuelve 404 para `/api/accounts/no-existe`.
- **When** — Se abre directamente `/cuentas/no-existe`.
- **Then** — La vista informa de que la cuenta no existe y permite regresar al listado sin mostrar un saldo anterior.

### AC-06 · Cambio rápido de selección (FR-03, FR-04)

- **Given** — La respuesta de `acc-1` sigue pendiente.
- **When** — Se abre `acc-2` y la primera respuesta llega en último lugar.
- **Then** — El nombre, saldo y moneda siguen correspondiendo a `acc-2`.

### AC-07 · Composición y limpieza (FR-01, FR-05)

- **Given** — Un anfitrión de prueba monta el detalle junto a un panel independiente.
- **When** — Se desmonta Cuentas durante una consulta y se vuelve a montar.
- **Then** — El otro panel conserva contenido y estilos. La instancia retirada deja de recibir cambios y solo se ve un detalle activo.

### AC-08 · Navegación accesible (FR-02, FR-03, FR-05)

- **Given** — El listado se presenta a 360 y 1280 píxeles de ancho.
- **When** — Se recorre con Tab y se abre una tarjeta con Enter.
- **Then** — El foco es visible, el saldo y la moneda se leen sin desplazamiento horizontal y el detalle autónomo no muestra un panel vacío de movimientos.
