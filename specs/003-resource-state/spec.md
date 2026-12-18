# 003 · Estado por recurso

**Especificación aprobada** · [Plan aprobado](plan.md) · [Tareas](tasks.md)

## Objetivo y alcance

Cuentas y Movimientos necesitan consultar el estado de cada recurso y recibir sus cambios aunque haya varias solicitudes en curso. Una respuesta antigua no debe sustituir información más reciente.

La especificación añade una API opcional a `@bank/http-client`, independiente del framework. Conserva los métodos y promesas de [001 · Cliente HTTP](../001-http-client/spec.md). La clasificación de errores y la cancelación por señal dependen del contrato de [002 · Manejo de errores](../002-error-handling/spec.md).

Quedan fuera los adaptadores de interfaz, la persistencia, la caché compartida por URL, los reintentos automáticos y los cambios en las aplicaciones.

## Decisiones aprobadas

- **D1 · Identidad y API (acordadas).** El consumidor crea una instancia por operación con `client.resource(fn)`. Cada instancia tiene su propio estado, incluso si comparte ruta con otra. Varias vistas pueden observar la misma instancia. Los argumentos de `execute(...args)` pertenecen a cada ejecución y no crean instancias adicionales.
- **D2 · Concurrencia.** Solo la última ejecución iniciada controla el estado, incluida la carga. Las anteriores continúan hasta que terminan o el consumidor las cancela.
- **D3 · Recarga.** El recurso conserva el último resultado válido durante la recarga y si esta falla. Al reintentar se limpia el error.
- **D4 · Suscripción (acordada).** Cada observador recibe el estado actual de inmediato. La baja retira solo su registro, incluso cuando es el último. La cancelación HTTP sigue siendo explícita.

## Ejemplo de Movimientos en el consumidor

Con base `/api`, el consumidor define las rutas, los tipos de negocio y cuándo refrescar la lista.

```ts
const movements = client.resource(() => client.get<Movement[]>('/movements'));
const registerMovement = client.resource((body: NewMovement) =>
  client.post<Movement>('/movements', body),
);

await movements.execute();
const created = await registerMovement.execute({
  accountId: 'acc-1',
  type: 'credit',
  amountCents: 15000,
  concept: 'Depósito en efectivo',
});

try {
  await movements.execute();
} catch (error) {
  mostrarAvisoDeRefresco(created, error);
}
```

La vista puede mostrar la lista mientras el botón refleja `registerMovement.getState().loading`. El bloque de recuperación cubre solo el último GET. Si falla, el consumidor puede ofrecer actualizar la lista sin volver a registrar el movimiento.

## Requisitos funcionales

- **FR-01** — Cada recurso expone mediante `getState()` su estado tipado con `data: T | undefined`, `loading: boolean` y `error: HttpClientError | undefined`. Leer o suscribirse no inicia solicitudes. Las instancias son independientes (D1).
- **FR-02** — Al iniciar una solicitud se activa la carga y se limpia el error. Al terminar la solicitud vigente se desactiva la carga. Un éxito reemplaza los datos, incluso con `undefined`. Un fallo conserva los datos y expone el mismo error que recibe quien espera la promesa (D3).
- **FR-03** — Solo la última solicitud iniciada en una instancia puede publicar su resultado. Cada promesa conserva su propia resolución o rechazo. Un resultado obsoleto no modifica el estado ni genera avisos (D2).
- **FR-04** — Cada llamada a `subscribe(observer)` entrega al observador el estado actual al registrarse y una notificación por cada cambio observable posterior de ese recurso. Cada aviso contiene el estado completo que se puede leer en ese momento (D4).
- **FR-05** — Cada alta devuelve una función de baja repetible que retira su registro y libera la referencia al observador asociada a esa alta. La baja no interrumpe peticiones, borra datos ni afecta a otras altas (D4).
- **FR-06** — Para una función `fn: (...args: Args) => Promise<T>`, `client.resource(fn)` devuelve un recurso cuyo método `execute(...args: Args): Promise<T>` invoca una vez a `fn` con esos argumentos. El resultado determina el tipo de `data` en la lectura y la suscripción. Se mantiene el uso directo de los métodos HTTP mediante promesas.
- **FR-07** — Cada operación se ejecuta solo a petición del consumidor. El control de resultados obsoletos afecta únicamente al estado y las notificaciones. No impide escrituras duplicadas ni garantiza idempotencia.

## Criterios de aceptación

### AC-01 · Estado inicial y primera consulta (FR-01, FR-02, FR-04)

- **Given** — Un consumidor TypeScript estricto sin framework crea un recurso de cuentas y se suscribe.
- **When** — Lee el estado, inicia una consulta y recibe `[{"id":1}]`.
- **Then** — Antes de la consulta hay cero envíos. El observador recibe exactamente tres estados en orden, inicialmente sin datos ni error y con carga inactiva, después con carga activa y finalmente con la lista, sin error y con carga inactiva. Cada lectura coincide con el aviso correspondiente.

### AC-02 · Consultas simultáneas independientes (FR-01, FR-02, FR-04)

- **Given** — Dos instancias A y B consultan simultáneamente la misma ruta y cada una tiene un observador.
- **When** — A falla con HTTP 503 mientras B sigue pendiente y luego B recibe una lista vacía.
- **Then** — Solo A publica el error y termina su carga al fallar. B mantiene la carga hasta recibir `[]` y termina sin error. El éxito de B no altera A ni avisa a su observador.

### AC-03 · La anterior termina primero (FR-02, FR-03, FR-04)

- **Given** — Se inician A y después B sobre un mismo recurso sin datos.
- **When** — A devuelve `1` o falla mientras B sigue pendiente.
- **Then** — La promesa A entrega su propio resultado. El recurso sigue cargando sin datos ni error y sin avisos adicionales. Cuando B devuelve `2`, publica únicamente `2` y desactiva la carga.

### AC-04 · Respuestas fuera de orden (FR-02, FR-03, FR-04)

- **Given** — A y después B se inician sobre el mismo recurso sin datos. B termina primero con `2` o, en otro caso, con HTTP 503.
- **When** — A termina después con `1` o con un error de red, en variantes separadas para cada desenlace de B.
- **Then** — Desde que termina B la carga está inactiva. En las cuatro combinaciones se conserva el resultado de B, incluido su error si falló. A resuelve o rechaza según corresponda sin producir avisos.

### AC-05 · Recarga fallida y recuperación (FR-02, FR-04)

- **Given** — El recurso contiene `7` y tiene un observador activo.
- **When** — Se recarga, vence el plazo y se inicia otra consulta que devuelve `0`.
- **Then** — Los avisos mantienen `7` durante la recarga, tras el fallo y al reintentar. El fallo deja la carga inactiva con el mismo error `TIMEOUT` del rechazo. El reintento limpia el error al empezar y termina con `0` sin error ni carga.

### AC-06 · Éxito sin contenido (FR-02)

- **Given** — Un recurso contiene `7`.
- **When** — La consulta vigente recibe 204 o 205.
- **Then** — Los datos pasan a `undefined`, la carga queda inactiva y no hay error.

### AC-07 · Baja durante una petición (FR-04, FR-05)

- **Given** — Dos observadores se suscriben durante una carga y reciben inmediatamente el estado de carga.
- **When** — El primero ejecuta dos veces su baja, la petición termina y después se realiza otra consulta.
- **Then** — El primero conserva un único aviso. El segundo recibe además el resultado inicial, el inicio de la segunda carga y su resultado. Ninguna baja lanza una excepción.

### AC-08 · Última baja y nueva suscripción (FR-01, FR-04, FR-05)

- **Given** — Hay una petición pendiente y un único observador.
- **When** — Se da de baja, la petición devuelve `3` y el mismo observador vuelve a suscribirse.
- **Then** — La señal sigue sin cancelar y la promesa resuelve con `3`. Durante la baja no hay avisos. Al volver recibe una sola vez el estado con `3` y carga inactiva, sin otro envío. La siguiente recarga produce un solo aviso de inicio y uno de finalización.

### AC-09 · Cancelación explícita (FR-02, FR-03, FR-04)

- **Given** — Un recurso con valor `7` tiene una recarga vigente y una suscripción activa.
- **When** — El consumidor cancela la petición mediante su señal.
- **Then** — La promesa rechaza con `ABORT`. El observador recibe el mismo error, con `7` y carga inactiva, y sigue recibiendo los cambios de la siguiente consulta.

### AC-10 · Argumentos y resultados por operación (FR-01, FR-06)

- **Given** — Un consumidor TypeScript estricto define las dos operaciones del ejemplo.
- **When** — Comprueba los tipos de las llamadas, de `getState()` y de los estados recibidos por `subscribe`.
- **Then** — El GET sin argumentos devuelve `Promise<Movement[]>` y el POST con un `NewMovement` devuelve `Promise<Movement>`. Los datos admiten respectivamente una lista o un movimiento, además de `undefined`. TypeScript rechaza un cuerpo en el GET y la omisión del cuerpo en el POST. El GET directo sigue devolviendo `Promise<Movement[]>`.

### AC-11 · Registro confirmado y refresco fallido (FR-01, FR-02, FR-06, FR-07)

- **Given** — El GET inicial devolvió una lista y el consumidor observa ambas operaciones.
- **When** — Ejecuta el POST del ejemplo, recibe 201 con el movimiento creado y solicita un refresco que falla con HTTP 503.
- **Then** — Durante el registro solo el POST indica carga y la lista sigue visible. El POST recibe el cuerpo indicado una vez. Al terminar, su estado conserva el movimiento creado sin error ni carga. Solo el listado publica el 503. Al reintentar únicamente la lectura se cuentan tres GET en total y un solo POST.

### AC-12 · Dos escrituras explícitas (FR-03, FR-06, FR-07)

- **Given** — Un transporte de prueba acepta dos registros con el mismo cuerpo y devuelve identificadores distintos.
- **When** — El consumidor ejecuta dos veces el registro antes de recibir respuesta y la segunda ejecución termina primero.
- **Then** — Se envían dos POST y cada promesa entrega su propio movimiento. Según D2, el estado conserva el segundo movimiento y la respuesta tardía del primero no genera avisos.
