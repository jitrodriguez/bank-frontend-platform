# Historial de @bank/http-client

Los enlaces apuntan al commit que introdujo cada versión en el manifiesto. Para instalar el paquete consulta la [guía de uso](README.md#instalación).

## 0.3.0 · Estado por operación

[Commit cf56ff8](https://github.com/jitrodriguez/bank-frontend-platform/commit/cf56ff875f765eec254b6207cc7a8beb8b2bfbd1)

- Nueva opción `client.resource(fn)` para observar datos, carga y errores con `getState()`, `subscribe()` y `execute(...args)`. Solo la última ejecución iniciada actualiza el estado.
- Los cuatro métodos directos y los dobles de tipo `HttpClient` siguen disponibles. Para acceder a recursos conserva el tipo inferido de la fábrica o usa `ResourceHttpClient`.

## 0.2.0 · Errores tipados y plazos

[Commit 5446b1d](https://github.com/jitrodriguez/bank-frontend-platform/commit/5446b1d3a16d8b69aa5c3537a9a5a6fe8afc0478)

- Se incorporan `HttpClientError`, `isHttpClientError` y plazos globales y por petición. El cliente distingue cancelación externa y vencimiento del plazo.
- **Cambio observable.** El rechazo puede envolver el error nativo. Sustituye comprobaciones de `SyntaxError` o del nombre `AbortError` por el predicado público y las categorías `PARSE` o `ABORT`. Consulta la [referencia de errores](README.md#plazos-y-errores).

## 0.1.0 · Cliente REST

[Commit 2821bb4](https://github.com/jitrodriguez/bank-frontend-platform/commit/2821bb4f4be0a17f250cddb7b47cad4f652e9b2a)

Primera implementación del cliente tipado con Fetch. Incluye GET, POST, PUT y DELETE, base configurable, encabezados, serialización JSON y señal de cancelación.
