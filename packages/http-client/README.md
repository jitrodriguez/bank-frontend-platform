# @bank/http-client

Cliente REST para respuestas JSON en entornos ESM con Fetch. Cada instancia conserva su URL base y una copia de los encabezados iniciales.

## Probar desde el monorepo

```sh
pnpm --filter @bank/http-client test
pnpm --filter @bank/http-client pack --pack-destination /tmp
```

Para probarlo en otro proyecto instala el archivo generado con `npm install /tmp/bank-http-client-0.1.0.tgz`. Dentro del monorepo declara `"@bank/http-client": "workspace:*"` y compila la librería con `pnpm --filter @bank/http-client build`.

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
- Las opciones son opcionales. Admiten `signal` y `headers`. Un encabezado local sustituye al predeterminado solo durante esa petición.
- El tipo de respuesta describe el contrato esperado y no valida el JSON en ejecución. Usa `void` para respuestas 204 o 205, que devuelven `undefined`. DELETE usa `void` por defecto.
- Las respuestas fuera de 2xx rechazan la promesa con el estado HTTP. No hay reintentos automáticos. Puedes inyectar una implementación de `fetch` al crear el cliente para probarlo.
