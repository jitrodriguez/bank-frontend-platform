# @bank/http-client

**Librería HTTP reutilizable en TypeScript para equipos frontend.** Centraliza las peticiones REST, los errores y los estados de carga para que cada aplicación pueda elegir su framework y definir sus propias reglas de negocio.

[Instalar el paquete](packages/http-client/README.md#instalación) · [Consultar la API](packages/http-client/README.md#operaciones-y-configuración) · [Ver el código](packages/http-client/src/index.ts) · [Probar la demo](https://bank-demo-shell.vercel.app)

Dos aplicaciones demuestran su adopción. Cuentas usa React para consultar saldos y Movimientos usa Vue para registrar operaciones. Ambas declaran `@bank/http-client` como dependencia y funcionan de forma independiente o dentro del Shell.

## Primera consulta

Con el [paquete instalado](packages/http-client/README.md#instalación) y la [Mock API local](apps/mock-api/README.md) en el puerto 3001, guarda este ejemplo como módulo TypeScript ESM. El mismo cliente sirve para una consulta puntual y para una vista que necesita reaccionar a los cambios.

```ts
import { createHttpClient, isHttpClientError } from '@bank/http-client';

type Account = { id: string; name: string; balanceCents: number };
const client = createHttpClient({
  baseURL: 'http://127.0.0.1:3001/api',
  timeout: 5000,
});

const accounts = client.resource(() => client.get<Account[]>('/accounts'));
const unsubscribe = accounts.subscribe(({ data, loading, error }) => {
  if (loading) console.log('Cargando cuentas…');
  else if (error) console.log('Error de consulta', error.type);
  else if (data) console.log(data.map((account) => account.name));
});

try {
  await accounts.execute();
} catch (error) {
  if (!isHttpClientError(error)) throw error;
  // El observador ya recibió el error de la consulta.
} finally {
  unsubscribe();
}
```

Con los datos iniciales verás «Cargando cuentas…» y después los nombres «Cuenta diaria» y «Ahorros». Para obtener solo el resultado basta con `await client.get<Account[]>('/accounts')`. En una interfaz conserva la suscripción hasta desmontar la vista.

## Arquitectura y decisiones

El [paquete](packages/http-client/package.json) expone una entrada ESM con declaraciones TypeScript y no requiere dependencias de ejecución. La aplicación proporciona los endpoints, valida los datos de negocio y decide qué mostrar o cuándo refrescar.

```mermaid
flowchart LR
  A[Aplicación] -->|directo| C[Cliente]
  A --> R[Recurso]
  R -->|execute| C
  C --> T[Transporte]
  T -->|Fetch| S[API REST]
  C -.-> E[Errores]
  R -.-> E
  T -.-> E
```

| Módulo                                              | Responsabilidad y decisión                                                                                                                                                                                                             |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Cliente](packages/http-client/src/index.ts)        | Ofrece GET, POST, PUT y DELETE. Configura la base y los encabezados, valida las rutas y serializa en JSON los cuerpos de POST y PUT. Los genéricos describen el resultado esperado. La validación del esquema pertenece al consumidor. |
| [Transporte](packages/http-client/src/transport.ts) | Usa Fetch inyectable para probar fallos sin un servidor externo. Aísla señales y plazos por petición. Evita reintentos automáticos que podrían duplicar escrituras.                                                                    |
| [Errores](packages/http-client/src/errors.ts)       | Clasifica los fallos para que cada equipo pueda distinguir un rechazo HTTP, una cancelación y un plazo vencido sin interpretar mensajes. Las líneas discontinuas indican qué módulos usan esta clasificación.                          |
| [Recurso](packages/http-client/src/resource.ts)     | Aplica el patrón Observer a una operación. Publica datos, carga y error. Si dos ejecuciones se solapan, solo la última iniciada actualiza la vista. Cada promesa mantiene su propio resultado.                                         |

El recurso es opcional. En una recarga fallida conserva los últimos datos. Dar de baja a un observador deja la petición en curso y permite que otras vistas sigan escuchando. Para cancelar explícitamente usa `AbortSignal`. Consulta [errores](packages/http-client/README.md#plazos-y-errores) y [estado por operación](packages/http-client/README.md#estado-por-operación) para ver los casos límite.

## Dos consumidores independientes

| Aplicación                                            | Cómo usa el mismo paquete                                                                                                                                 |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Cuentas · React](apps/mfe-accounts/src/index.ts)     | Crea un recurso para la lista o el detalle, entrega el estado al panel y libera la suscripción al desmontarlo.                                            |
| [Movimientos · Vue](apps/mfe-movements/src/Panel.vue) | Refleja el estado de lectura en un `shallowRef`. Su [capa de datos](apps/mfe-movements/src/data.ts) usa una promesa directa para registrar el movimiento. |

Cada equipo instala la librería con `workspace:*` y compila su aplicación por separado. La lógica HTTP se mantiene en un único paquete. Las vistas y el estado de sus operaciones pertenecen a cada aplicación.

### Integración con el Shell

```mermaid
flowchart TD
  V[Contrato v1] -.-> S[Shell]
  V -.-> R[React]
  V -.-> U[Vue]
  S -->|monta| R
  S -->|monta| U
  U -->|confirma| S
  R --> C[Cliente HTTP]
  U --> C
  C --> A[API REST]
```

**Contrato v1** es el [acuerdo de montaje](packages/shell-contract/src/index.ts) entre el Shell y los consumidores. Las líneas discontinuas indican tipos compartidos al compilar. En ejecución, cada remoto expone `mount(container, context)`, recibe la ruta y las funciones de navegación y devuelve una función de limpieza. El Shell comprueba `contractVersion` antes de montarlo.

El [Shell](apps/shell/README.md) usa Module Federation y [remotes.json](apps/shell/public/remotes.json) para cargar los módulos. Las importaciones locales simplificarían el arranque. La federación permite desplegar un remoto compatible por separado, a cambio de gestionar errores de descarga y coordinar el contrato.

En una consulta, el Shell interpreta la URL y monta los paneles. React solicita la cuenta y Vue consulta los movimientos y filtra los de esa cuenta. Tras confirmar un registro, Vue comunica el identificador mediante `registered(accountId)`. El Shell coordina la navegación y los consumidores vuelven a leer el estado de la API. La librería desconoce las reglas del saldo.

**Cómo distinguir dos fallos.** Si un remoto no se descarga, el Shell ofrece reintentar su carga y el panel sano puede seguir visible. Si se cargó el módulo y falla el GET, el consumidor muestra el error de la consulta. Cancelar una petición al salir de una vista no revierte una escritura ya recibida. Ante un resultado incierto, consulta los movimientos antes de volver a registrar.

## Demostración y ejecución

**Probar en el navegador** · [Shell](https://bank-demo-shell.vercel.app) · [Cuentas](https://bank-demo-accounts.vercel.app/cuentas) · [Movimientos](https://bank-demo-movements.vercel.app/movimientos) · [API de cuentas](https://bank-demo-api.vercel.app/api/accounts)

La demo es pública, sin inicio de sesión y con datos ficticios compartidos. Las altas persisten hasta el reinicio de los datos de la demo. Usa el entorno local para probar escrituras de forma aislada.

### Primer recorrido local

Desde la raíz, con Node.js 22.23.1 y pnpm 11.9.0, instala las dependencias y compila los paquetes y las aplicaciones.

```sh
pnpm install --frozen-lockfile
pnpm build
```

Abre una terminal por proceso y déjalas activas. Para ver el conjunto usa las cuatro filas en orden. Para consultar solo la API basta la primera.

| Proceso                                           | Comando desde la raíz                       | Abrir                                                          |
| ------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------- |
| [Mock API](apps/mock-api/README.md)               | `pnpm --filter @bank/mock-api start`        | [Cuentas en JSON](http://127.0.0.1:3001/api/accounts)          |
| [Cuentas · React](apps/mfe-accounts/README.md)    | `pnpm --filter @bank/mfe-accounts preview`  | [Listado autónomo](http://127.0.0.1:5174/cuentas)              |
| [Movimientos · Vue](apps/mfe-movements/README.md) | `pnpm --filter @bank/mfe-movements preview` | [Listado autónomo](http://127.0.0.1:5175/movimientos)          |
| [Shell](apps/shell/README.md)                     | `pnpm --filter @bank/shell preview`         | [Cuenta diaria integrada](http://127.0.0.1:5173/cuentas/acc-1) |

1. Abre Cuenta diaria en el Shell. Con la API recién iniciada, el saldo es S/ 1,250.00. React muestra el detalle y Vue los movimientos de esa cuenta.
2. En Movimientos, abre un detalle. Después entra en [Registrar](http://127.0.0.1:5173/movimientos/nuevo), elige Cuenta diaria y registra un abono de 10.00 con un concepto ficticio.
3. Al confirmarse el registro, el Shell vuelve al detalle de la cuenta. El saldo esperado es S/ 1,260.00 y el listado incluye el abono. Reiniciar la API local restablece los datos iniciales.

### Desarrollo independiente

Mantén la API en 3001. Detén los procesos de vista previa con Ctrl+C antes de reutilizar sus puertos. Para trabajar sin el Shell ejecuta solo el comando de la aplicación elegida en otra terminal y abre su listado autónomo.

```sh
pnpm --filter @bank/mfe-accounts dev
pnpm --filter @bank/mfe-movements dev
```

Ambas aplicaciones admiten `VITE_API_BASE_URL` con el sufijo `/api` al iniciar Vite o compilar. Para probar el Shell con los módulos federados vuelve a la compilación y a los servidores `preview` de la tabla. El Shell sirve la navegación en 5173 y necesita el remoto correspondiente para mostrar cada panel.

## Verificación y distribución

Ejecuta las comprobaciones desde la raíz. Para Playwright libera primero los puertos de las vistas previas. La primera instalación de Chromium requiere conexión a Internet. Si ya tienes Chrome, la [guía del Shell](apps/shell/README.md) incluye una alternativa.

```sh
pnpm check
pnpm build
pnpm -r run test
pnpm --filter @bank/shell exec playwright install chromium
pnpm --filter @bank/shell run test:e2e
RUNNER_TEMP="$(mktemp -d)" bash .github/verify-package.sh
```

- `pnpm check` ejecuta ESLint, Prettier y TypeScript. Vitest comprueba el cliente, la API, los consumidores y el Shell. La [suite del cliente](packages/http-client/README.md#pruebas-desde-la-raíz-del-monorepo) exige al menos un 95 % agregado en cada métrica de líneas, ramas y funciones del JavaScript distribuido.
- Playwright prueba la navegación y la integración de módulos compilados en un navegador. Algunos escenarios controlan respuestas y fallos de red. El recorrido local anterior permite contrastar un registro con la API en memoria.
- El último comando, para macOS o Linux, empaqueta la librería, inspecciona su contenido, la instala en un proyecto ESM temporal y comprueba los tipos y los ejemplos de la guía instalada.

### Obtener el paquete

En [GitHub Actions](https://github.com/jitrodriguez/bank-frontend-platform/actions/workflows/ci.yml), abre una ejecución satisfactoria del commit que quieras evaluar. En **Artifacts**, descarga **bank-http-client** y descomprime el ZIP. Comprueba el nombre, la versión y la huella SHA-256 del archivo en `manifest.json`. Instala el archivo `.tgz` interior siguiendo la [guía de instalación](packages/http-client/README.md#instalación). Los artefactos se conservan 14 días. Para reproducir el paquete desde ese commit usa `pnpm --filter @bank/http-client pack --pack-destination /tmp`.

El [workflow](.github/workflows/ci.yml) ejecuta **Verify monorepo** en las PR a main y en cada push a main. Comprueba también la selección de despliegues con Ruby. Solo tras verificar un push a main, **Deploy affected projects** selecciona los proyectos afectados. Los cambios exclusivos de documentación se omiten. Consulta la [guía de despliegue](deploy/README.md) para conocer la configuración y los límites de la demo.

## Evolución y límites

Consulta la [versión del paquete](packages/http-client/package.json) y su [historial con commits](packages/http-client/CHANGELOG.md). Durante 0.x, los parches se reservan para correcciones compatibles y las versiones menores pueden incluir rupturas documentadas. Para estabilizar el contrato se exige una API documentada, adopción en ambos consumidores y pruebas de tipos y ejecución desde el paquete instalado.

Con la API estable, SemVer distingue correcciones compatibles (PATCH), ampliaciones compatibles (MINOR) y rupturas (MAJOR). La [política de migración](packages/http-client/README.md#compatibilidad-y-migración) exige anunciar una retirada y ofrecer una alternativa al menos una versión menor antes de eliminarla en una mayor. El contrato de montaje del Shell evoluciona por separado.

El ejemplo usa datos ficticios y carece de autenticación bancaria. Como mejoras futuras, se podría añadir idempotencia del lado servidor para registros y paginación de movimientos para evitar descargar el listado completo. La [especificación 008](specs/008-http-client-developer-experience/spec.md) relaciona la documentación con los entregables de la prueba.

## Cumplimiento del caso técnico

| Entregable                                      | Evidencia                                                                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Librería y dos consumidores funcionales         | [Cliente HTTP](packages/http-client/README.md), [Cuentas](apps/mfe-accounts/README.md) y [Movimientos](apps/mfe-movements/README.md)       |
| Pruebas automatizadas y CI/CD                   | [Integración HTTP](packages/http-client/test/integration/), [pruebas de navegador](apps/shell/e2e/) y [pipeline](.github/workflows/ci.yml) |
| Paquete distribuible, instalación e integración | [Instalación externa](packages/http-client/README.md#instalación) y [comprobación del archivo](.github/verify-package.sh)                  |
| Decisiones, ejecución y estrategia de evolución | [Arquitectura](#arquitectura-y-decisiones), [ejecución local](#primer-recorrido-local) y [compatibilidad](#evolución-y-límites)            |

Prueba técnica de Frontend Platform Engineering · Juan Andres Rodriguez Canahuire
