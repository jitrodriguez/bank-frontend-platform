# Plan · Estado por recurso

[Especificación 003 aprobada](spec.md) · **Plan aprobado** · [Tareas](tasks.md)

## Diseño

La fábrica de `packages/http-client/src/index.ts` incorporará `resource` al objeto que ya devuelve. Un módulo interno `src/resource.ts` mantendrá por instancia el estado, la identidad de la última ejecución y los observadores. Reutilizará los errores de [002](../002-error-handling/spec.md). El transporte seguirá a cargo de los métodos HTTP. No se modifican Fetch, los plazos, la serialización ni las señales.

El consumidor decide qué operación envolver, con qué argumentos y cuándo ejecutarla. El ejemplo de Movimientos de la especificación se documentará en el README del paquete. No se añadirán dependencias, adaptadores de framework ni cambios en `apps/`.

### Alternativas y decisiones

| Decisión                                   | Alternativa                                 | Motivo                                                                                                      |
| ------------------------------------------ | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Una instancia por llamada a `resource(fn)` | Registro compartido por URL                 | GET y POST de Movimientos comparten ruta y tienen resultados y estados distintos.                           |
| Identidad única por ejecución              | Contador de peticiones pendientes           | La carga termina al finalizar la ejecución más reciente, aunque siga pendiente una anterior.                |
| Ignorar resultados antiguos al publicar    | Abortar la petición anterior                | Cada promesa conserva su desenlace. Abortar el transporte tampoco garantiza revertir una escritura.         |
| Un registro por suscripción                | Conjunto de funciones únicas                | Dos altas del mismo observador deben poder darse de baja por separado.                                      |
| Ampliar el retorno de la fábrica           | Añadir un método obligatorio a `HttpClient` | Los dobles de prueba y los adaptadores existentes que implementan los cuatro métodos siguen siendo válidos. |

### Ejecución y publicación

Cada instancia empieza con `data` y `error` en `undefined` y `loading` en `false`. Crear, leer o suscribirse no ejecuta la operación.

1. Al entrar en `execute`, asignar una identidad nueva antes de avisar a los observadores. Conservar los datos, activar la carga y borrar el error. La identidad cambia incluso si los tres campos siguen iguales.
2. Invocar una vez a `fn(...args)`. Capturar tanto excepciones síncronas como rechazos. El recurso no añade argumentos, reintentos, cancelaciones ni llamadas a otras operaciones.
3. Al finalizar, comprobar la identidad antes de publicar. Una ejecución antigua solo resuelve o rechaza su propia promesa. Evitar un cierre incondicional de la carga en `finally`.
4. Para la ejecución vigente, desactivar la carga. En éxito, sustituir los datos incluso con `undefined`, `null`, `false` o `0`. En fallo, conservar los datos y publicar el mismo objeto de error que devuelve el rechazo. Publicar antes de entregar el desenlace al consumidor.

Solo se publica si cambia algún campo según `Object.is`. Se crea un objeto de estado nuevo, congelado superficialmente, por cambio. `getState()` devuelve la misma referencia hasta el siguiente cambio. Los datos y errores conservan su identidad. El consumidor debe tratar los datos como inmutables.

El último resultado pertenece a la instancia. Cambiar los argumentos no crea un historial por cuenta. Para evitar mostrar datos de otra cuenta o sesión, el consumidor debe crear una instancia distinta cuando cambie ese contexto.

### Suscripciones

Cada alta registra un observador síncrono y le entrega el estado actual de inmediato. La baja elimina su registro y su referencia al observador incluso si el consumidor conserva la función de baja. Las siguientes bajas son inocuas. Al salir el último observador se conserva el estado y la petición sigue su curso.

Cada publicación recorre una copia de los registros y omite los que ya se dieron de baja. Las altas durante el aviso reciben solo su entrega inicial para ese estado. Si un observador inicia otra ejecución, encolar la publicación anidada hasta terminar la actual y comprobar de nuevo su vigencia al aplicarla. Así todos los observadores ven el mismo orden y `getState()` coincide con cada aviso.

Propagar una excepción de la entrega inicial tras deshacer el alta. En avisos posteriores, aislar al observador que lance una excepción, continuar con los demás y comunicar la excepción al entorno mediante `reportError` si está disponible o relanzarla en una microtarea. Un fallo de la vista no debe convertir un POST confirmado en un rechazo de `execute`. Una excepción sin capturar puede terminar un proceso Node.

## Contrato y compatibilidad

Firmas aprobadas para la entrada pública ESM de `@bank/http-client`.

```ts
export interface ResourceState<T> {
  readonly data: T | undefined;
  readonly loading: boolean;
  readonly error: HttpClientError | undefined;
}

export interface Resource<Args extends unknown[], T> {
  execute(...args: Args): Promise<T>;
  getState(): ResourceState<T>;
  subscribe(observer: (state: ResourceState<T>) => void): () => void;
}

export interface ResourceHttpClient extends HttpClient {
  resource<Args extends unknown[], T>(
    fn: (...args: Args) => Promise<T>,
  ): Resource<Args, T>;
}

export declare function createHttpClient(
  config: HttpClientConfig,
): ResourceHttpClient;
```

Los tipos se reexportarán desde la raíz del paquete. La fábrica será la única entrada necesaria en ejecución. La tupla `Args` conserva argumentos obligatorios y opcionales. Por ejemplo, una función que recibe `signal: AbortSignal` puede pasarlo a `client.get`. La baja del observador no acciona esa señal.

### Errores de la operación

Si `isHttpClientError` reconoce el fallo, se conserva íntegro, incluidos `ABORT` y `TIMEOUT`. Exigir que la función delegue en el cliente y tratar una excepción o rechazo ajeno al contrato como `VALIDATION` mediante `failure('VALIDATION', cause)`. Se conserva la causa sin copiar su texto al mensaje. La promesa y el estado vigente comparten el mismo error normalizado.

La alternativa de propagar cualquier valor sin clasificar exigiría ampliar el tipo de `error` o dejar el fallo fuera del estado. La clasificación elegida mantiene el tipo aprobado, pero un error del código consumidor podría confundirse con una petición inválida. No se debe inferir que el servidor no recibió la petición a partir de ese fallo de la función. Documentar esta distinción en la guía de uso.

### Versión y migración

Se prevé `0.3.0` sobre `0.2.0` como ampliación de la API. `get`, `post`, `put` y `delete` conservan sus firmas y promesas. El código anotado explícitamente con `HttpClient` sigue funcionando con esos métodos. Para acceder a `resource` deberá conservar la inferencia de la fábrica o usar `ResourceHttpClient`. Los consumidores que enumeren todas las propiedades del cliente verán un método adicional.

## Verificación

Usar `node:test` contra el JavaScript compilado desde `packages/http-client/test/resource.test.mjs`. Controlar el orden con promesas que la prueba pueda resolver o rechazar explícitamente, sin pausas temporizadas. Usar datos ficticios y Fetch inyectado para comprobar métodos, cuerpos y recuentos.

- **AC-01 y AC-02.** Comparar las secuencias completas de estados y avisos con las lecturas. Comprobar cero envíos iniciales y dos instancias independientes con la misma URL.
- **AC-03 y AC-04.** Resolver primero cada posición en pruebas separadas. Combinar éxito y fallo tardíos con éxito y fallo vigentes. Verificar ambas promesas, la carga y la ausencia de avisos redundantes.
- **AC-05, AC-06 y AC-09.** Comprobar conservación de datos, identidad del error, recuperación, 204 y 205, valores falsos válidos y cancelación explícita. Simular también un rechazo ajeno al cliente según la política aprobada.
- **AC-07 y AC-08.** Contar entregas tras bajas repetidas, última baja y nueva alta. Incluir dos altas de la misma función, bajas durante un aviso, ejecución anidada y observadores que lanzan. Revisar la liberación de referencias sin depender del momento de la recolección de basura.
- **AC-10.** Ampliar `.github/verify-package.sh` para instalar el paquete generado en un consumidor ESM externo. Compilar con TypeScript estricto, comprobar inferencia de GET y POST, argumentos opcionales, llamadas inválidas con `@ts-expect-error` y compatibilidad con un doble de tipo `HttpClient`. Ejecutar el JavaScript usando solo importaciones públicas.
- **AC-11 y AC-12.** Simular GET, POST 201, GET 503 y reintento del GET. Verificar tres lecturas y un registro, con lista anterior visible y registro confirmado. En otro caso, completar dos POST explícitos en orden inverso y verificar dos resultados individuales y un único estado vigente.

Desde la raíz, con las versiones fijadas en el repositorio, ejecutar durante la implementación

```sh
pnpm install --frozen-lockfile
pnpm --filter @bank/http-client run test
pnpm check
pnpm build
pnpm -r run test
RUNNER_TEMP="$(mktemp -d)" bash .github/verify-package.sh
```

Revisar **Verify monorepo** para el commit de la futura PR. Registrar por separado la evidencia local, la instalación externa y la CI en la fase correspondiente.
