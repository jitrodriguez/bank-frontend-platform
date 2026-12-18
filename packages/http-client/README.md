# @bank/http-client

Cliente REST para respuestas JSON en entornos ESM con Fetch. Cada instancia conserva su URL base y una copia de los encabezados iniciales.

## Probar desde el monorepo

```sh
pnpm --filter @bank/http-client test
pnpm --filter @bank/http-client pack --pack-destination /tmp
```

Para probarlo en otro proyecto instala el archivo generado con `npm install /tmp/bank-http-client-0.2.0.tgz`. Dentro del monorepo declara `"@bank/http-client": "workspace:*"` y compila la librería con `pnpm --filter @bank/http-client build`.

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
