# Plan · Manejo de errores del cliente HTTP

[Especificación 002 aprobada](spec.md) · [Tareas y evidencia](tasks.md)

## Diseño

El cambio se concentra en `packages/http-client`. La entrada ESM de `src/index.ts` mantiene la fábrica y el flujo común de los cuatro métodos. Se separan internamente la creación e identificación de errores, el control de cancelación y plazo por petición y la lectura de respuestas. Los módulos internos se importan con extensión `.js` para que el paquete compilado funcione en Node ESM.

Se mantienen Fetch inyectable, las API web y TypeScript estricto. Ningún proyecto en `apps/` necesita cambios. Angular, React, Vue y otros consumidores deciden cómo mostrar errores, validar datos de negocio y reintentar. La verificación externa se amplía en `.github/verify-package.sh`, que ya ejecuta el flujo **Verify monorepo**.

### Alternativas y decisiones

| Decisión                                                                         | Alternativa considerada                         | Motivo de la elección                                                                                                                                            |
| -------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unión discriminada sobre errores nativos y una función pública de identificación | Una clase pública por categoría                 | Permite distinguir los siete casos desde `unknown`, conservar `TypeError` para rutas prohibidas y evitar que el consumidor importe siete constructores.          |
| Leer una vez con `response.text()` y después usar `JSON.parse`                   | Capturar todos los fallos de `response.json()`  | Separar las dos etapas distingue una interrupción de lectura de un JSON incompleto incluso si el transporte arroja un `SyntaxError`.                             |
| Controlador y temporizador por petición con plazo                                | Usar solo `Promise.race` contra un temporizador | El controlador permite interrumpir el transporte y la lectura. El rechazo independiente permite cumplir el plazo aunque un transporte inyectado ignore la señal. |
| Conservar la señal original cuando no hay plazo                                  | Crear siempre una señal compuesta               | Conserva la identidad de la señal exigida por [001, AC-04](../001-http-client/spec.md#ac-04--opciones-de-escritura) y evita temporizadores por defecto.          |

### Flujo de una operación

1. **Creación.** Validar en la fábrica la presencia y el tipo de `baseURL`, la disponibilidad del transporte, los encabezados globales y el plazo global. Conservar bases relativas como `/api` y copiar los encabezados. Un fallo lanza `CONFIG` de forma síncrona.
2. **Preparación.** Dentro del método asíncrono, comprobar la ruta relativa, construir encabezados aislados, validar el plazo local y serializar el cuerpo si se proporcionó. Conservar `undefined` como ausencia de cuerpo y valores como `false` y `0`. Si un cuerpo proporcionado no produce texto JSON o la serialización falla, rechazar con `VALIDATION`. Los errores de esta etapa implican cero envíos.
3. **Inicio.** Comprobar si la señal ya está cancelada antes de enviar. Rechazar con `ABORT` en ese caso. Resolver el plazo local sobre el global. Con plazo, pasar al transporte la señal de un controlador privado y propagar a este la cancelación externa. Sin plazo, pasar la señal recibida si existe. Activar el temporizador solo al iniciar el envío.
4. **Envío y lectura.** Invocar el transporte una sola vez. Observar la cancelación y el vencimiento hasta completar la lectura del cuerpo. Resolver según la tabla siguiente. Limitar cada captura de excepciones a su etapa para evitar reclasificar errores ya identificados.
5. **Finalización.** Registrar una sola vez el primer resultado. Si gana la cancelación externa o el plazo, fijar `ABORT` o `TIMEOUT` antes de abortar el controlador privado y rechazar sin esperar al transporte. La fuente del evento determina la categoría, incluso cuando la señal externa procede de `AbortSignal.timeout()`. Retirar escuchas y limpiar el temporizador en todas las salidas. Observar y descartar resoluciones o rechazos tardíos sin iniciar otro envío.

| Situación mientras la operación sigue activa            | Resultado                                                                                             |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| El transporte falla antes de entregar respuesta         | `NETWORK` con causa                                                                                   |
| 204 o 205                                               | Resolver `undefined` sin leer el cuerpo                                                               |
| Otro 2xx con lectura interrumpida                       | `NETWORK` con causa                                                                                   |
| Otro 2xx con lectura completa                           | Resolver el JSON, incluidos `null`, `false` y `0`. Si el análisis falla, rechazar con `PARSE` y causa |
| Fuera de 2xx con JSON válido                            | `HTTP` con estado y valor íntegro en `data`                                                           |
| Fuera de 2xx con cuerpo vacío, ilegible o JSON inválido | `HTTP` con estado, sin `data` y con causa cuando exista                                               |

Una respuesta HTTP fallida conserva su estado aunque falle la lectura. Si la cancelación o el plazo ganan durante esa lectura, prevalece el primer evento. Abortar el transporte no garantiza que el servidor haya descartado una escritura.

## Contrato y compatibilidad

La versión **0.2.0** cambia la clasificación de errores observables respecto a 0.1.0. La única entrada pública sigue siendo `@bank/http-client`.

```ts
export interface HttpClientConfig {
  baseURL: string;
  headers?: HeadersInit;
  fetch?: typeof fetch;
  timeout?: number;
}

export interface RequestOptions {
  headers?: HeadersInit;
  signal?: AbortSignal;
  timeout?: number;
}

export type HttpClientError = Error &
  (
    | { type: 'CONFIG' }
    | { type: 'VALIDATION' }
    | { type: 'NETWORK' }
    | { type: 'HTTP'; status: number; data?: unknown }
    | { type: 'PARSE' }
    | { type: 'ABORT' }
    | { type: 'TIMEOUT' }
  );

export declare function isHttpClientError(
  value: unknown,
): value is HttpClientError;
```

- **Superficie pública.** Se mantienen `createHttpClient(config: HttpClientConfig): HttpClient`, los genéricos, argumentos y retornos `Promise<T>` de GET, POST, PUT y DELETE definidos en el [plan 001](../001-http-client/plan.md). La nueva función está disponible en JavaScript y en las declaraciones. `HttpClientError` se importa solo como tipo.
- **Identificación.** Crear un `Error` nativo, o un `TypeError` para rutas prohibidas, con marca interna no enumerable mediante `Symbol.for('@bank/http-client/error')`. La función comprueba la marca, el mensaje, la categoría y el estado numérico en HTTP. La clave compartida permite reconocer errores de varias copias del paquete en un mismo entorno. La marca sirve para identificación y no autentica datos externos.
- **Privacidad.** `Error` aporta `message` y `cause?: unknown` en ES2022. Usar mensajes técnicos fijos por categoría, con el estado en `HTTP 503`, por ejemplo. Conservar la causa original cuando exista, incluido el motivo de cancelación. Evitar registrar errores o interpolar datos de petición, respuesta o causa en el mensaje. Tratar `data` y `cause` como potencialmente sensibles.
- **Plazo.** Aceptar únicamente enteros de 1 a 2 147 483 647 ms. El cero es inválido. Omitir la opción local hereda el valor global. Omitir ambas deja la operación sin límite propio. Un plazo inválido global genera `CONFIG` y uno local genera `VALIDATION`.
- **Migración.** Sustituir comprobaciones de `instanceof SyntaxError`, nombres como `AbortError` o análisis del mensaje por `isHttpClientError(error)` y una selección por `error.type`. Validar `data` antes de acceder a propiedades de negocio. Mantener la comprobación de `TypeError` para rutas externas sigue siendo válido. Un transporte personalizado debe devolver una respuesta compatible con Fetch, incluida la lectura mediante `text()`, y respetar la señal para detener efectivamente la E/S.

## Verificación

La siguiente estrategia corresponde a la implementación futura. Todos los identificadores de la tabla pertenecen a la especificación 002. Se conservarán también las pruebas de regresión de 001.

| Criterios     | Nivel y comprobación                                                                                                                                                                                                                                                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01         | Probar las siete categorías y valores ajenos con `node:test`. En el consumidor ESM externo, importar el tipo y la función desde el paquete instalado, estrechar `unknown` y comprobar con `@ts-expect-error` el acceso a `status` fuera de HTTP y a propiedades de `data` sin validación. Ejecutar un rechazo 422 real del cliente con Fetch inyectado.         |
| AC-02 a AC-04 | Distinguir lanzamiento síncrono de rechazo mediante `assert.throws` y `assert.rejects`. Cubrir ambos extremos válidos del plazo, valores inválidos, rutas externas, encabezados y cuerpo circular. Contar cero envíos y verificar recuperación posterior.                                                                                                       |
| AC-05 y AC-06 | Inyectar 422 y 503 con datos ficticios, JSON, HTML, cuerpo vacío y flujo interrumpido. Comprobar estado, datos, causa, mensaje y ausencia de llamadas a consola. Repetir con cancelación durante la lectura de un 503.                                                                                                                                          |
| AC-07 a AC-09 | Usar respuestas y flujos controlados para separar lectura y análisis. Contrastar JSON malformado, 204, 205, valores falsos, fallo previo a la respuesta y fallo del flujo 200. Verificar identidad de la causa.                                                                                                                                                 |
| AC-10 a AC-13 | Usar reloj simulado de `node:test` y promesas controladas. Comprobar cero envíos con señal precancelada, aislamiento, identidad sin plazo, prioridad local, vencimiento global, ausencia de límite a los 12 s y ambos órdenes de cancelación durante la lectura. Verificar limpieza y resultado único incluso si el transporte ignora la señal o rechaza tarde. |
| AC-14         | Contar invocaciones por método ante 503, desconexión y timeout. Avanzar el reloj otro plazo completo tras el rechazo y exigir un único intento.                                                                                                                                                                                                                 |

**Integración.** Extender la prueba con servidor HTTP local en puerto efímero para observar un único POST fallido y la interrupción de una respuesta cuyo cuerpo queda pendiente después de enviar encabezados. Sincronizar la cancelación con la recepción de encabezados y cerrar conexiones al terminar. Reservar las comprobaciones de tiempos exactos para el reloj simulado.

**Ejecución prevista desde la raíz.** Usar Node de `.nvmrc` y pnpm de `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm --filter @bank/http-client run test
pnpm check
pnpm build
pnpm -r run test
RUNNER_TEMP=$(mktemp -d) bash .github/verify-package.sh
```

El último comando debe empaquetar e instalar el `.tgz` fuera del monorepo, compilar en modo estricto y ejecutar el consumidor sin frameworks. Mantener las comprobaciones anteriores de lectura y escritura. Cuando exista una PR de implementación, revisar **Verify monorepo** y el artefacto `bank-http-client` por separado de los resultados locales.
