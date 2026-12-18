# 001 · Cliente HTTP para servicios REST

[Plan](plan.md) · [Tareas y evidencia](tasks.md)

## Objetivo y alcance

Cuentas y Movimientos necesitan consultar y registrar datos sin repetir la configuración de Fetch. Esta especificación toma como referencia la [implementación inicial de la PR #4](https://github.com/jitrodriguez/bank-frontend-platform/pull/4) y define las condiciones para integrarla. La clasificación de errores, el timeout, los estados de carga y la caché quedan para cambios posteriores.

## Requisitos funcionales

- **FR-01** — Cada cliente debe combinar su URL base con rutas relativas y rechazar destinos externos antes del envío.
- **FR-02** — Los encabezados y la señal de una petición deben quedar aislados de las demás.
- **FR-03** — El cliente debe ejecutar GET, POST, PUT y DELETE, serializar cuerpos JSON y resolver respuestas con o sin contenido.
- **FR-04** — Una respuesta HTTP fallida debe rechazar la promesa sin repetir la operación.
- **FR-05** — Un consumidor TypeScript debe poder instalar el paquete y usar su API pública sin un framework.

## Criterios de aceptación

### AC-01 · Composición de rutas (FR-01)

- **Given** — Base `/api/`.
- **When** — Se solicita `/accounts?page=2` y luego `accounts`.
- **Then** — Fetch recibe `/api/accounts?page=2` y `/api/accounts`, en ese orden.

### AC-02 · Destinos externos (FR-01)

- **Given** — Un cliente con encabezados configurados.
- **When** — Se pasa `https://example.org`, `//example.org` o una ruta con barra invertida.
- **Then** — La promesa rechaza con TypeError y el transporte recibe cero llamadas.

### AC-03 · Encabezados por petición (FR-02)

- **Given** — El cliente usa `X-Channel: web` y `Accept: application/json`.
- **When** — Solo la primera de dos consultas indica `x-channel: mobile`.
- **Then** — La primera usa mobile y conserva Accept. La segunda usa web.

### AC-04 · Opciones de escritura (FR-02, FR-03)

- **Given** — Un PUT con cuerpo booleano falso, tipo de contenido explícito y AbortSignal.
- **When** — Fetch responde 205.
- **Then** — Fetch recibió el texto `false`, el tipo indicado y la misma señal. La promesa resuelve con `undefined`.

### AC-05 · Operaciones REST (FR-03)

- **Given** — Un servidor local con la colección `/api/items`.
- **When** — Se consulta la colección, se crea y actualiza un elemento con `{"amount":150}` y se elimina el elemento 1.
- **Then** — El servidor recibe GET sin cuerpo, POST y PUT con JSON y DELETE en `/api/items/1`. El cliente entrega el JSON de 200 y 201 y devuelve `undefined` para 204.

### AC-06 · Registro fallido (FR-04)

- **Given** — El servicio responde 503.
- **When** — Se intenta registrar un movimiento.
- **Then** — El consumidor recibe un rechazo que identifica el estado 503. El transporte registra un solo POST.

### AC-07 · Consumo externo (FR-05)

- **Given** — Un proyecto ESM temporal con el archivo .tgz instalado.
- **When** — Se importa `createHttpClient`, se compila en modo estricto y se solicita una cuenta con id de tipo string.
- **Then** — El consumidor compila con las declaraciones distribuidas y obtiene el id ficticio `a1` al ejecutarse.

### AC-08 · Contrato de escritura (FR-05)

- **Given** — Un POST declara un cuerpo de tipo `{ amount: number }`.
- **When** — Se compila una llamada con `amount: 150` y otra con `amount: "150"`.
- **Then** — TypeScript acepta la primera y diagnostica un error de tipo en la segunda.
