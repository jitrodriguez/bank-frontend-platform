# @bank/http-client

Cliente REST para TypeScript y JavaScript ESM con Fetch. Cada cliente conserva su URL base y sus encabezados iniciales. Puedes usar promesas directas o suscribirte al estado de una operación. Las rutas, la validación de negocio y la presentación quedan en tu aplicación.

[Inicio rápido](#inicio-rápido) · [Operaciones](#operaciones-y-configuración) · [Errores](#plazos-y-errores) · [Recursos](#estado-por-operación) · [Historial](CHANGELOG.md)

## Instalación

Usa un entorno ESM con Fetch y las API web de cancelación. Los ejemplos se verifican con Node 22.23.1 y TypeScript estricto. En el navegador puedes usar la URL base relativa `/api`. En Node usa una URL absoluta.

**En el workspace.** Declara `"@bank/http-client": "workspace:*"` en las dependencias de la aplicación. Desde la raíz instala con `pnpm install` al añadir la dependencia y compila con `pnpm --filter @bank/http-client build`. Con el lockfile ya actualizado usa `pnpm install --frozen-lockfile`.

**En un proyecto externo.** Descarga el artefacto **bank-http-client** de una [ejecución de CI](https://github.com/jitrodriguez/bank-frontend-platform/actions/workflows/ci.yml) y extrae el archivo `.tgz`. También puedes generarlo desde la raíz con `pnpm --filter @bank/http-client pack --pack-destination /tmp`. Para probar la versión 0.3.0, coloca el archivo en `/tmp` o ajusta la ruta. Ejecuta en un directorio vacío fuera del monorepo, en macOS o Linux.

```sh
npm init -y
npm pkg set type=module
npm install /tmp/bank-http-client-0.3.0.tgz
npm install --save-dev typescript
```

## Inicio rápido

Desde la raíz del [repositorio](https://github.com/jitrodriguez/bank-frontend-platform) con las dependencias instaladas, inicia `pnpm --filter @bank/mock-api start` en otra terminal. Si solo tienes el paquete, usa una instancia accesible de la [API de prueba](https://github.com/jitrodriguez/bank-frontend-platform/blob/90f913e03545d0fe740f54d4625d942ef5be4230/apps/mock-api/README.md) y sustituye la URL. Guarda el bloque en `accounts.ts` dentro de tu proyecto.

<!-- example:accounts -->

```ts
import { createHttpClient } from '@bank/http-client';

type Account = { id: string; name: string; balanceCents: number };

export async function readAccounts(baseURL = 'http://127.0.0.1:3001/api') {
  const api = createHttpClient({
    baseURL,
    headers: { Accept: 'application/json' },
  });
  const accounts = await api.get<Account[]>('/accounts');
  const detail = await api.get<Account>('/accounts/acc-1', {
    headers: { 'X-Channel': 'web' },
  });
  return { accounts, detail };
}
```

Compila y ejecuta desde el proyecto externo. El resultado muestra la lista y el detalle de Cuenta diaria con identificador `acc-1`.

```sh
npx tsc --strict --module nodenext --target es2022 accounts.ts
node --input-type=module -e "import { readAccounts } from './accounts.js'; console.log(await readAccounts())"
```

Los bloques TypeScript marcados en el código fuente de esta guía se compilan y ejecutan en CI. Cada bloque es un módulo separado. Para probar los demás, cambia el nombre del archivo y la función importada como se indica en cada sección.

## Operaciones y configuración

`createHttpClient(config: HttpClientConfig)` devuelve un `ResourceHttpClient`. Configura `baseURL`, `headers`, `timeout` en milisegundos y, opcionalmente, un transporte `fetch`. Cada llamada acepta `RequestOptions` con `headers`, `signal` y `timeout`. El encabezado local sustituye al global del mismo nombre solo para esa llamada.

| Método                             | Cuerpo enviado | Resultado                                 |
| ---------------------------------- | -------------- | ----------------------------------------- |
| `get<T>(path, options?)`           | Ninguno        | `Promise<T>`                              |
| `post<T, B>(path, body, options?)` | JSON de tipo B | `Promise<T>`                              |
| `put<T, B>(path, body, options?)`  | JSON de tipo B | `Promise<T>`                              |
| `delete<T>(path, options?)`        | Ninguno        | `Promise<T>`, por defecto `Promise<void>` |

Las rutas son relativas a la base, con o sin barra inicial. Se conserva la consulta. Se rechazan esquemas externos, rutas que comienzan por `//` y barras invertidas. Los genéricos describen el contrato esperado. Valida el JSON de negocio antes de confiar en él. Un 204 o 205 devuelve `undefined`, por lo que corresponde usar `void`. No hay reintentos automáticos.

### Escribir con POST

En `credit.ts`, cada llamada a `credit()` crea un abono de 10.00 en la cuenta local y devuelve el movimiento con su identificador. Usa datos ficticios y una API local recién iniciada para observar el efecto.

<!-- example:credit -->

```ts
import { createHttpClient } from '@bank/http-client';

type Credit = {
  accountId: string;
  type: 'credit';
  amountCents: number;
  concept: string;
};

export function credit(baseURL = 'http://127.0.0.1:3001/api') {
  const api = createHttpClient({ baseURL });
  return api.post<Credit & { id: string }, Credit>('/movements', {
    accountId: 'acc-1',
    type: 'credit',
    amountCents: 1000,
    concept: 'Abono de prueba',
  });
}
```

### Probar PUT y DELETE sin servidor

La Mock API bancaria admite GET y POST. En `items.ts`, `editItems()` inyecta un transporte local para inspeccionar las dos solicitudes sin enviar tráfico. PUT usa el canal local y DELETE vuelve al canal global. Ambas respuestas 204 producen `undefined`.

<!-- example:items -->

```ts
import { createHttpClient } from '@bank/http-client';

export async function editItems() {
  const requests: Request[] = [];
  const api = createHttpClient({
    baseURL: 'https://example.invalid/api',
    headers: { 'X-Channel': 'web' },
    fetch: async (url, init) => {
      requests.push(new Request(url, init));
      return new Response(null, { status: 204 });
    },
  });
  const updated = await api.put<void, { name: string }>(
    '/items/1',
    { name: 'Prueba' },
    { headers: { 'X-Channel': 'demo' } },
  );
  const removed = await api.delete('/items/1');
  return { requests, updated, removed };
}
```

## Plazos y errores

El cliente no impone un plazo por defecto. Configura `timeout` en la fábrica o por petición con un entero de 1 a 2 147 483 647 ms. El valor local prevalece y cubre el envío y la lectura del cuerpo. Cancelar una escritura o agotar su plazo no garantiza que el servidor la haya descartado.

La fábrica lanza `CONFIG` de forma síncrona ante una configuración inválida. Los métodos rechazan sus promesas con `VALIDATION` antes de enviar, `NETWORK` por fallos de transporte, `HTTP` por respuestas fuera de 2xx, `PARSE` por JSON inválido en una respuesta satisfactoria, `ABORT` por cancelación externa o `TIMEOUT` al vencer el plazo.

Importa `isHttpClientError` desde `@bank/http-client` para identificar un error capturado como `unknown` y consultar `error.type` en lugar de depender del nombre o la clase del error original. Las rutas prohibidas siguen produciendo un `TypeError`. Solo `HTTP` incluye `status` y puede incluir el JSON del servidor en `data`. Valida su estructura antes de usarlo. Tanto `data` como `cause` pueden contener información sensible.

En `diagnose.ts`, `diagnose()` consulta una cuenta inexistente y devuelve `HTTP 404 ACCOUNT_NOT_FOUND`. Una señal ya cancelada produce `ABORT`. Para probar `TIMEOUT`, pasa un transporte de prueba que mantenga pendiente la respuesta hasta vencer el plazo.

<!-- example:diagnose -->

```ts
import { createHttpClient, isHttpClientError } from '@bank/http-client';

export async function diagnose(
  baseURL = 'http://127.0.0.1:3001/api',
  signal = new AbortController().signal,
  transport = globalThis.fetch,
  timeout = 5000,
) {
  try {
    const api = createHttpClient({ baseURL, fetch: transport, timeout });
    await api.get('/accounts/inexistente', { signal });
    return 'OK';
  } catch (error: unknown) {
    if (!isHttpClientError(error)) throw error;
    if (error.type !== 'HTTP') return error.type;
    const data = error.data;
    const code =
      data &&
      typeof data === 'object' &&
      'code' in data &&
      typeof data.code === 'string'
        ? data.code
        : 'UNKNOWN';
    return `HTTP ${error.status} ${code}`;
  }
}
```

## Estado por operación

Usa `client.resource(fn)` cuando una vista necesite observar una operación. Para una petición puntual siguen disponibles las promesas directas. La fábrica infiere `ResourceHttpClient`. Si tu variable está anotada como `HttpClient`, conserva la inferencia o usa `ResourceHttpClient` para acceder a `resource`. Los dobles con solo los cuatro métodos HTTP siguen siendo válidos como `HttpClient`.

### Consultar y registrar movimientos

Define una instancia para la lista y otra para el registro. Aunque compartan URL, el botón puede indicar que el registro está en curso mientras la lista sigue visible. Este ejemplo recibe el cliente creado con base `/api` y una función que actualiza la vista.

<!-- example:movements -->

```ts
import type { ResourceHttpClient, ResourceState } from '@bank/http-client';

export type NewMovement = {
  accountId: string;
  type: 'credit' | 'debit';
  amountCents: number;
  concept: string;
};
export type Movement = NewMovement & { id: string; createdAt: string };

export function movementView(
  client: ResourceHttpClient,
  render: (list: ResourceState<Movement[]>, saving: boolean) => void,
) {
  const list = client.resource((signal?: AbortSignal) =>
    client.get<Movement[]>('/movements', signal ? { signal } : {}),
  );
  const register = client.resource((body: NewMovement) =>
    client.post<Movement, NewMovement>('/movements', body),
  );

  const update = () => render(list.getState(), register.getState().loading);
  const stopList = list.subscribe(update);
  const stopRegister = register.subscribe(update);

  return {
    list,
    register,
    async save(body: NewMovement) {
      const created = await register.execute(body);
      try {
        await list.execute();
        return { created, refreshed: true };
      } catch {
        return { created, refreshed: false };
      }
    },
    dispose() {
      stopList();
      stopRegister();
    },
  };
}
```

Llama a `await view.list.execute()` al abrir la vista y a `await view.save(body)` al enviar el formulario. Gestiona el rechazo de cada promesa. Si el registro se confirma y falla el refresco, `save` devuelve el movimiento creado con `refreshed: false`. Consulta `view.list.getState().error` y ofrece reintentar solo `view.list.execute()`. Dos llamadas explícitas a `save` pueden crear dos movimientos.

### Ciclo de vida

- Crear un recurso, leerlo o suscribirse no hace peticiones. Cada alta recibe inmediatamente el estado actual y después cada cambio. Al inicio `loading` vale `false` y tanto `data` como `error` valen `undefined`.
- `execute(...args)` conserva los argumentos y el resultado de la función. Activa la carga y limpia el error. Conserva los datos durante la recarga y si falla. Un éxito los reemplaza incluso si devuelve `undefined`. Trata los datos como inmutables. Solo se congela el objeto de estado.
- Solo la última ejecución iniciada controla el estado y la carga. Cada promesa mantiene su desenlace. Cambiar los argumentos no separa los datos por clave. Crea otra instancia al cambiar de cuenta o sesión.
- Al cerrar la vista llama a `view.dispose()`. Cada baja es repetible y deja intactas las peticiones. Para cancelar una lectura pasa `controller.signal` a `view.list.execute` y llama a `controller.abort()` en un `AbortController`. El rechazo será `ABORT`.
- Un fallo del cliente conserva su identidad. Una excepción o rechazo ajeno al cliente dentro de `fn` se convierte en `VALIDATION` con la causa original. En este caso el envío pudo haberse producido. Evita repetir escrituras sin comprobar su resultado.
- Usa observadores síncronos. Si la primera entrega lanza una excepción, el alta se revierte y la excepción se propaga. Los fallos posteriores se comunican mediante `reportError` o se relanzan en una microtarea. Los otros observadores y la promesa de la operación conservan su resultado. Una excepción sin capturar puede terminar un proceso Node.

## Integración en aplicaciones

- **React.** En [Cuentas](https://github.com/jitrodriguez/bank-frontend-platform/blob/90f913e03545d0fe740f54d4625d942ef5be4230/apps/mfe-accounts/src/index.ts), el montaje configura el cliente, crea un recurso y pasa el estado al panel. Al desmontar se retira la suscripción y se cancela la lectura.
- **Vue.** [La capa de datos](https://github.com/jitrodriguez/bank-frontend-platform/blob/90f913e03545d0fe740f54d4625d942ef5be4230/apps/mfe-movements/src/data.ts) configura el cliente y las consultas y ejecuta el POST. [El panel](https://github.com/jitrodriguez/bank-frontend-platform/blob/90f913e03545d0fe740f54d4625d942ef5be4230/apps/mfe-movements/src/Panel.vue) guarda la lectura en un recurso, actualiza un `shallowRef` y se da de baja con `onUnmounted`. El [formulario](https://github.com/jitrodriguez/bank-frontend-platform/blob/90f913e03545d0fe740f54d4625d942ef5be4230/apps/mfe-movements/src/Register.vue) controla la confirmación de la escritura.

**Ejemplo conceptual de préstamos.** El equipo define su tipo de préstamo y la ruta de su servicio. Dos vistas del mismo listado pueden compartir un recurso. Al cambiar de titular o sesión, retira las suscripciones y crea otra instancia para evitar mostrar datos anteriores. El framework controla el montaje y el cliente conserva la misma API.

## Compatibilidad y migración

Consulta el [historial con commits](CHANGELOG.md). Desde 0.1.0, actualiza primero las comprobaciones de errores nativos a `isHttpClientError` y el discriminador `type` introducidos en 0.2.0. Desde 0.2.0, los recursos de 0.3.0 son opcionales. Puedes seguir usando promesas con `HttpClient` o usar `ResourceHttpClient` para acceder a `resource`.

Durante 0.x un parche corrige fallos sin romper el contrato. Una versión menor puede añadir funciones o introducir cambios incompatibles documentados con una alternativa y pasos de migración. Revisa el historial antes de actualizar. Para declarar estable la API se exige un contrato documentado, adopción en los dos consumidores y pruebas de compatibilidad de tipos y ejecución desde el paquete instalado.

| Situación hipotética          | Desde 0.3.0                   | Con una API estable                                                                            |
| ----------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------- |
| Corregir una fuga al cancelar | 0.3.1                         | PATCH                                                                                          |
| Añadir una opción compatible  | 0.4.0                         | MINOR                                                                                          |
| Retirar un método             | 0.4.0 con migración explícita | MAJOR, tras anunciar la deprecación y ofrecer una alternativa al menos una versión menor antes |

Estas reglas describen la evolución prevista. El contrato de montaje de los remotos del Shell tiene su propio ciclo de versiones.

## Pruebas desde la raíz del monorepo

Usa la versión de Node de `.nvmrc` y la de pnpm de `package.json`. Instala con `pnpm install --frozen-lockfile`. Permite conexiones a `127.0.0.1`. Cada escenario de integración arranca su propia Mock API en un puerto libre y la cierra al terminar, incluso si falla una aserción. Puedes mantener el servidor de desarrollo en el puerto 3001.

| Comando                                                | Cuándo usarlo                                                                                                                                                           |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @bank/http-client run test:client`      | Aislar el comportamiento del cliente, errores, tiempos límite y recursos. Incluye pruebas unitarias con Fetch controlado y pruebas HTTP con servidores locales propios. |
| `pnpm --filter @bank/http-client run test:integration` | Probar la API pública contra `apps/mock-api` con Fetch real. Comprueba saldos, movimientos, errores HTTP y recuperación sin duplicar registros.                         |
| `pnpm --filter @bank/http-client run test:coverage`    | Ejecutar ambas suites y los controles del informe de cobertura. Es la misma verificación que ejecuta `pnpm --filter @bank/http-client run test`.                        |

Los tres comandos compilan el cliente. Vitest ejecuta las pruebas TypeScript en Node. Para verificar sus tipos y los de los auxiliares usa `pnpm check`. Para repetir un caso tras compilar, ejecuta `pnpm --filter @bank/http-client exec vitest run test/error-handling.test.ts -t "AC-13"`. Las suites parciales sirven para diagnosticar casos concretos. En CI, **Verify monorepo** ejecuta la suite completa mediante `pnpm -r run test` y después instala el paquete en un consumidor externo.

### Interpretar la cobertura

Consulta la fila `All files` del informe V8 de Vitest. Se exige **al menos un 95 % en cada métrica** del conjunto de módulos JavaScript de `dist`. Las líneas indican código ejecutado, las ramas indican caminos recorridos y las funciones indican cuáles fueron llamadas. Los totales se calculan sobre los recuentos de todo el paquete. Las filas por archivo ayudan a localizar huecos. Las aplicaciones, pruebas y dependencias quedan fuera.

El proceso falla si falta un módulo en el informe LCOV aunque los porcentajes restantes sean altos. Ante «Sin cobertura registrada», compara el inventario de `dist/` con el informe. Los módulos sin ejecutar también deben aparecer. El informe temporal se elimina al terminar. La consola conserva el resumen y las líneas pendientes.

### Reproducir un fallo de CI

1. Usa el mismo commit y ejecuta `pnpm check`, `pnpm build` y `pnpm -r run test`. Si falla una aserción, identifica su archivo y el criterio indicado en el nombre del caso. Repite la suite parcial correspondiente. Un error `listen EPERM` indica que el entorno restringe el servidor local.
2. Para comprobar el cierre tras un fallo, ejecuta `node --experimental-strip-types packages/http-client/test/integration/failing-case.ts` después de compilar. Este caso aislado debe terminar con código 1 y el mensaje `intentional teardown check`. La prueba principal comprueba esa salida y la liberación del puerto.
3. Para diagnosticar cobertura, ejecuta `pnpm --filter @bank/http-client run test:coverage`. Los casos de `test/quality` comprueban los límites y los informes incompletos con muestras locales. Para ensayar un umbral deliberadamente más alto en la suite parcial, usa el siguiente comando tras compilar. En la versión 0.3.0 se espera código 1 por cobertura de ramas inferior al 100 %.

```sh
pnpm --filter @bank/http-client exec vitest run test/resource.test.ts --coverage --coverage.thresholds.branches=100
```
