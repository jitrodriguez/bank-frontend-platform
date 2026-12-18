# Plan · Cliente HTTP

[Especificación](spec.md) · [Tareas](tasks.md)

## Diseño

En `packages/http-client`, una fábrica conserva una copia de los encabezados iniciales y la base por instancia. Los cuatro métodos delegan la composición de la ruta, el envío y la lectura de la respuesta en una función común. La aplicación elige los endpoints y los modelos de dominio. La librería solo depende de las API web Fetch y Headers.

## Contrato y compatibilidad

La entrada ESM de `@bank/http-client` exporta `createHttpClient(config: HttpClientConfig): HttpClient` y los tipos públicos `HttpClientConfig`, `HttpClient` y `RequestOptions`.

- La configuración exige `baseURL: string` y admite `headers?: HeadersInit` y `fetch?: typeof fetch`. Una base relativa requiere un entorno que pueda resolverla.
- Las opciones admiten `headers?: HeadersInit` y `signal?: AbortSignal`. Se entrega la señal al transporte.
- `get<T>(path, options?)` y `delete<T>(path, options?)` omiten el cuerpo. `post<T, B>(path, body, options?)` y `put<T, B>(path, body, options?)` serializan B como JSON con `application/json` por defecto.
- Los métodos devuelven `Promise<T>`. Los genéricos por defecto son `unknown`, salvo T de DELETE, que es `void`. Para 204 y 205 el consumidor debe declarar `void`. El tipo T no valida datos en ejecución.
- Una ruta externa causa TypeError. Una respuesta fuera de 2xx produce un error con el estado HTTP. Los fallos del transporte y de lectura JSON se propagan al consumidor.

La versión propuesta 0.1.0 introduce la primera API sobre el módulo vacío 0.0.0. No requiere migrar consumidores en main. Durante 0.x se documentará cualquier incompatibilidad y su migración. Tras estabilizar la API se aplicará SemVer.

## Verificación

En la rama de implementación, ejecutar `pnpm --filter @bank/http-client test` para los casos unitarios con Fetch inyectado y la integración con un servidor local. Ejecutar también `pnpm check`, `pnpm build` y `pnpm -r run test`.

Para AC-07, ejecutar `RUNNER_TEMP=$(mktemp -d) bash .github/verify-package.sh` después de instalar las dependencias. El script instala el tarball fuera del workspace, compila y ejecuta el ejemplo. Para AC-08, añadir al consumidor una llamada válida y otra con `@ts-expect-error` dentro de una función que no se ejecute. Así la compilación fallará si se pierde la restricción del cuerpo.

La CI de esta PR documental solo ejecuta las pruebas disponibles en main. Repetir la verificación del paquete al actualizar la PR #4.
