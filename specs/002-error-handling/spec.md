# 002 · Manejo de errores del cliente HTTP

[Plan](plan.md) · [Tareas y evidencia](tasks.md)

## Objetivo y alcance

Los consumidores de `@bank/http-client` necesitan distinguir por qué falló una operación y decidir cómo recuperarse sin interpretar mensajes de texto. El contrato se aplica a GET, POST, PUT y DELETE en cualquier entorno compatible con Fetch, incluido el uso desde Angular, React, Vue o JavaScript sin framework.

Esta especificación amplía la [001 · Cliente HTTP](../001-http-client/spec.md). Conserva las promesas, los resultados satisfactorios y el rechazo de destinos externos. El consumidor decide si reintenta, qué muestra al usuario y cómo valida los datos de negocio. Quedan fuera los adaptadores de interfaz, la validación de esquemas, los estados de carga y la caché.

## Requisitos funcionales

- **FR-01** — El paquete debe exportar el tipo `HttpClientError` y la función `isHttpClientError(value: unknown): value is HttpClientError`. Cada fallo clasificado debe ser un `Error` con un discriminador `type`, un `message: string` técnico y, cuando exista un error original, `cause?: unknown`. Solo los errores `HTTP` exponen `status: number` y `data?: unknown`. Los métodos rechazan su promesa en caso de fallo.
- **FR-02** — La configuración inválida del cliente debe producir `CONFIG` al crear el cliente. Una ruta prohibida, encabezados inválidos por petición, un timeout local inválido o un fallo de serialización JSON deben producir `VALIDATION` antes del envío. Las rutas prohibidas deben seguir generando un `TypeError` reconocible por la función pública.
- **FR-03** — Una respuesta fuera de 2xx debe producir `HTTP` con el estado recibido. Si el cuerpo contiene JSON válido, el cliente debe conservar su valor en `data`. Un cuerpo vacío o con JSON malformado debe dejar `data` en `undefined` y conservar la clasificación HTTP.
- **FR-04** — Una respuesta 2xx cuyo cuerpo se haya leído por completo y carezca de JSON válido debe producir `PARSE`, salvo 204 y 205, que resuelven con `undefined`. La validez del JSON es independiente del tipo genérico declarado por el consumidor.
- **FR-05** — Un fallo del transporte antes de recibir una respuesta o durante la lectura de una respuesta 2xx debe producir `NETWORK` si la operación no se canceló ni venció. El consumidor debe poder distinguir una lectura interrumpida de un documento JSON malformado.
- **FR-06** — La cancelación mediante `signal?: AbortSignal` debe producir `ABORT` solo en la petición afectada. Si la señal ya está cancelada, el cliente debe evitar el envío.
- **FR-07** — El cliente debe aceptar `timeout?: number` en milisegundos en la configuración global y por petición. El valor local prevalece sobre el global. Si ambos se omiten, el cliente no impone límite. Al vencer el plazo debe cancelar la operación y rechazar con `TIMEOUT`. El primer evento entre cancelación, vencimiento y finalización determina el resultado.
- **FR-08** — Cada invocación debe llamar al transporte como máximo una vez. El cliente debe evitar registros automáticos y excluir del mensaje técnico los cuerpos, encabezados, parámetros de consulta y mensajes del backend.

### Límites aprobados

- La creación del cliente falla de forma síncrona si faltan opciones obligatorias, los encabezados globales son inválidos o el timeout global es inválido. Se mantienen las bases relativas admitidas por la especificación 001.
- Un timeout explícito debe ser un entero entre 1 y 2 147 483 647 ms. Cero es inválido. Omitir el valor local hereda el global.
- El plazo abarca desde el inicio del envío hasta completar la lectura del cuerpo. Si se interrumpe la lectura de una respuesta HTTP fallida, se conserva su estado y se omite `data`, salvo que antes se haya cancelado o agotado el plazo.

### Compatibilidad con 0.1.0

El cliente actual propaga directamente los errores del transporte y del análisis JSON. Al clasificarlos, puede cambiar el resultado de comprobaciones como `instanceof SyntaxError` o `error.name === 'AbortError'`. Los consumidores deben usar `isHttpClientError(error)` y consultar `error.type`. El error original queda disponible en `cause` cuando corresponda. El contenido de `data` y `cause` puede ser sensible.

## Criterios de aceptación

### AC-01 · Identificación pública sin framework (FR-01)

- **Given** — Un consumidor TypeScript estricto que importa desde `@bank/http-client` y captura un valor `unknown`.
- **When** — Aplica `isHttpClientError` a errores de las siete categorías, a `null` y a un `Error` común.
- **Then** — La función devuelve verdadero para las siete categorías y falso para los otros dos valores. En la rama verdadera se puede consultar `type` y `message`. Al distinguir `HTTP`, se obtiene un estado numérico y se requiere validar `data` antes de acceder a sus propiedades.

### AC-02 · Configuración global inválida (FR-02, FR-07)

- **Given** — Una base `/api` y, en casos independientes, un encabezado global con nombre `X Invalid` o un timeout de `0`, `-1`, `1.5`, `NaN`, `Infinity` o `2147483648`.
- **When** — Se invoca `createHttpClient`.
- **Then** — La llamada lanza inmediatamente un error `CONFIG` y el transporte recibe cero llamadas.

### AC-03 · Destino prohibido (FR-02, FR-08)

- **Given** — Un cliente con base `/api`.
- **When** — Se solicita `https://example.org`, `//example.org` o una ruta con barra invertida.
- **Then** — Cada promesa rechaza con un `TypeError` de tipo `VALIDATION` y el transporte recibe cero llamadas.

### AC-04 · Petición inválida (FR-02, FR-07)

- **Given** — Un cliente válido y, por separado, un cuerpo con referencia circular, un encabezado local con nombre `X Invalid` o un timeout local de `-1`.
- **When** — Se intenta un POST a `/movements`.
- **Then** — Cada promesa rechaza con `VALIDATION` sin enviar datos. El fallo de serialización conserva su causa. Una petición válida posterior puede completarse con el mismo cliente.

### AC-05 · Error de negocio y privacidad (FR-01, FR-03, FR-08)

- **Given** — Una petición con `Authorization: Bearer ficticio`, consulta `?ref=demo123` y cuerpo `{"amount":150}`.
- **When** — El servidor responde 422 con `{"code":"INSUFFICIENT_FUNDS","message":"Saldo insuficiente"}`.
- **Then** — El error tiene tipo `HTTP`, estado 422 y el JSON completo en `data`. Su mensaje identifica el estado y excluye el token, la referencia, el importe, el código de negocio y el texto del servidor. La librería no escribe en consola.

### AC-06 · Error HTTP sin JSON utilizable (FR-03, FR-05)

- **Given** — Tres respuestas 503 con cuerpo vacío, HTML o lectura interrumpida, respectivamente.
- **When** — El cliente procesa cada respuesta.
- **Then** — En los tres casos rechaza con `HTTP`, `status` igual a 503 y `data` igual a `undefined`. La interrupción conserva su causa.

### AC-07 · Respuesta satisfactoria con JSON inválido (FR-04)

- **Given** — Respuestas 200 con cuerpo vacío, solo espacios o el texto incompleto `{"id":`.
- **When** — Se completa la lectura de cada cuerpo.
- **Then** — Cada promesa rechaza con `PARSE` y conserva el error original de análisis.

### AC-08 · Respuestas válidas y sin contenido (FR-04)

- **Given** — Dos respuestas sin contenido (204 y 205) y tres respuestas 200 con los valores JSON `null`, `false` y `0`.
- **When** — Se procesan las cinco respuestas.
- **Then** — Las promesas resuelven respectivamente con `undefined`, `undefined`, `null`, `false` y `0`.

### AC-09 · Fallo de transporte (FR-01, FR-05)

- **Given** — Una petición sin cancelación ni timeout.
- **When** — El transporte falla antes de recibir una respuesta o se interrumpe la lectura de un cuerpo 200.
- **Then** — En ambos casos el rechazo es `NETWORK`, sin estado HTTP y con el fallo original en `cause`.

### AC-10 · Cancelación previa y aislamiento (FR-06, FR-08)

- **Given** — Una señal ya cancelada y otras dos señales independientes activas.
- **When** — Se inicia un GET con cada señal y se cancela la segunda petición mientras espera la respuesta.
- **Then** — La primera rechaza con `ABORT` sin envío. La segunda se interrumpe con `ABORT`. La tercera puede resolver normalmente. El transporte recibe dos llamadas en total.

### AC-11 · Ausencia de plazo predeterminado (FR-07)

- **Given** — Un cliente y una petición sin timeout configurado.
- **When** — El transporte entrega una respuesta 200 con JSON válido tras 12 segundos.
- **Then** — El cliente acepta el resultado sin cancelar la petición al cumplirse 10 segundos.

### AC-12 · Prioridad y aislamiento del plazo local (FR-07)

- **Given** — Un cliente con timeout de 10 000 ms y dos peticiones simultáneas. Solo la primera especifica 5 000 ms.
- **When** — Ambas siguen pendientes a los 5 000 ms y la segunda recibe JSON válido a los 7 000 ms.
- **Then** — La primera se cancela a los 5 000 ms con `TIMEOUT` y la segunda resuelve. Una tercera petición sin valor local que siga pendiente a los 10 000 ms desde su envío vence con `TIMEOUT`.

### AC-13 · Cancelación y vencimiento durante la lectura (FR-06, FR-07)

- **Given** — Una petición con plazo de 1 000 ms que recibe encabezados a los 100 ms y mantiene pendiente el cuerpo.
- **When** — El consumidor cancela a los 900 ms en un caso y a los 1 100 ms en otro.
- **Then** — El primer caso termina con `ABORT` y el segundo con `TIMEOUT`. Ningún evento posterior modifica el resultado.

### AC-14 · Un único intento por operación (FR-08)

- **Given** — Un POST de un movimiento ficticio que recibe 503, pierde la conexión o agota su plazo, en casos independientes.
- **When** — Se observa el rechazo y transcurre otro intervalo igual al plazo configurado.
- **Then** — El transporte registra exactamente un POST en cada caso. El mismo límite de una llamada por invocación se mantiene para GET, PUT y DELETE ante esos fallos.
