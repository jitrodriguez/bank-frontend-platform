# @bank/http-client

Cliente REST para respuestas JSON en entornos ESM con Fetch. Cada instancia conserva su URL base y una copia de los encabezados iniciales.

## Probar desde el monorepo

```sh
pnpm --filter @bank/http-client test
pnpm --filter @bank/http-client pack --pack-destination /tmp
```

Para probarlo en otro proyecto instala el archivo generado con `npm install /tmp/bank-http-client-0.3.0.tgz`. Dentro del monorepo declara `"@bank/http-client": "workspace:*"` y compila la librería con `pnpm --filter @bank/http-client build`.

## Uso

```ts
import { createHttpClient } from '@bank/http-client';

type Account = { id: string };
const api = createHttpClient({
  baseURL: 'http://127.0.0.1:3001/api',
  headers: { Accept: 'application/json' },
});

const accounts = await api.get<Account[]>('/accounts');
const account = await api.get<Account>('/accounts/1', {
  headers: { 'X-Channel': 'web' },
});
```

En el navegador también puedes usar una base relativa como `/api`. Los endpoints son rutas relativas a la base, con o sin barra inicial. El cliente conserva los parámetros de consulta y rechaza URLs externas como endpoints.

- `get<T>(path, options)` y `delete<T>(path, options)` envían la petición sin cuerpo.
- `post<T, B>(path, body, options)` y `put<T, B>(path, body, options)` serializan el cuerpo como JSON. El segundo genérico permite comprobar el tipo del cuerpo.
- Las opciones de petición admiten `signal`, `headers` y `timeout`. Un encabezado local sustituye al predeterminado solo durante esa petición.
- El tipo de respuesta describe el contrato esperado y no valida el JSON en ejecución. Usa `void` para respuestas 204 o 205, que devuelven `undefined`. DELETE usa `void` por defecto.
- Las respuestas fuera de 2xx rechazan la promesa con el estado HTTP. No hay reintentos automáticos. Puedes inyectar una implementación de `fetch` al crear el cliente para probarlo.

## Plazos y errores

El cliente no impone un plazo por defecto. Configura `timeout` en la fábrica o por petición con un entero de 1 a 2 147 483 647 ms. El valor local prevalece y cubre el envío y la lectura del cuerpo. Cancelar una escritura o agotar su plazo no garantiza que el servidor la haya descartado.

La fábrica lanza `CONFIG` de forma síncrona ante una configuración inválida. Los métodos rechazan sus promesas con `VALIDATION` antes de enviar, `NETWORK` por fallos de transporte, `HTTP` por respuestas fuera de 2xx, `PARSE` por JSON inválido en una respuesta satisfactoria, `ABORT` por cancelación externa o `TIMEOUT` al vencer el plazo.

Importa `isHttpClientError` desde `@bank/http-client` para identificar un error capturado como `unknown` y consultar `error.type` en lugar de depender del nombre o la clase del error original. Las rutas prohibidas siguen produciendo un `TypeError`. Solo `HTTP` incluye `status` y puede incluir el JSON del servidor en `data`. Valida su estructura antes de usarlo. Tanto `data` como `cause` pueden contener información sensible.

## Estado por operación desde 0.3.0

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
