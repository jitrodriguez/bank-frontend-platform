# Plataforma de banca personal

Prueba técnica de Frontend Platform Engineering · Juan Andres Rodriguez Canahuire

Dos equipos usan el mismo [cliente HTTP de TypeScript](packages/http-client/README.md) para consultar cuentas en React y registrar movimientos en Vue. Cada aplicación se puede ejecutar por separado. El Shell las reúne en una misma navegación y combina el saldo y los movimientos de una cuenta.

**Probar en el navegador** · [Shell](https://bank-demo-shell.vercel.app) · [Cuentas](https://bank-demo-accounts.vercel.app/cuentas) · [Movimientos](https://bank-demo-movements.vercel.app/movimientos) · [API de cuentas](https://bank-demo-api.vercel.app/api/accounts)

La demo es pública, sin inicio de sesión y con datos ficticios compartidos. Las altas persisten hasta el reinicio de los datos de la demo. Usa el entorno local para probar escrituras de forma aislada.

## Primer recorrido local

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
3. Vuelve al detalle de la cuenta. El saldo esperado es S/ 1,260.00 y el listado incluye el abono. Reiniciar la API local restablece los datos iniciales.

### Desarrollo independiente

Mantén la API en 3001. Detén los procesos de vista previa con Ctrl+C antes de reutilizar sus puertos. Para trabajar sin el Shell ejecuta solo el comando de la aplicación elegida en otra terminal y abre su listado autónomo.

```sh
pnpm --filter @bank/mfe-accounts dev
pnpm --filter @bank/mfe-movements dev
```

Ambas aplicaciones admiten `VITE_API_BASE_URL` con el sufijo `/api` al iniciar Vite o compilar. Para probar el Shell con los módulos federados vuelve a la compilación y a los servidores `preview` de la tabla. El Shell sirve la navegación en 5173 y necesita el remoto correspondiente para mostrar cada panel.

## Arquitectura y decisiones

```mermaid
flowchart TD
  S["Shell · rutas e historial"] -->|carga en ejecución| A["Cuentas · React"]
  S -->|carga en ejecución| M["Movimientos · Vue"]
  M -->|registro confirmado| S
  C["Contrato de montaje v1"] -. tipos .-> S
  C -. tipos .-> A
  C -. tipos .-> M
  A -->|importa| H["@bank/http-client"]
  M -->|importa| H
  H -->|Fetch| API["API REST · cuentas y movimientos"]
```

Las flechas discontinuas representan tipos de compilación. Cada consumidor declara `@bank/http-client` mediante `workspace:*` e incluye su propio uso de la librería en la compilación. Compartir el contrato y el código permite tener recursos y suscripciones independientes.

| Decisión                                                                                                                                                  | Alternativa y coste                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El [Shell](apps/shell/README.md) carga los módulos ESM mediante Module Federation y [remotes.json](apps/shell/public/remotes.json).                       | Importarlos localmente simplificaría el arranque. La carga remota permite desplegar una aplicación compatible por separado, a cambio de gestionar fallos de descarga y compatibilidad de montaje. |
| [El contrato compartido](packages/shell-contract/src/index.ts) define `mount`, navegación, notificación del registro y limpieza.                          | Acoplar un componente Vue a React haría depender a ambos de su implementación. Con el contrato v1 cada equipo mantiene su ciclo de vida y coordina los cambios incompatibles con el Shell.        |
| [El cliente](packages/http-client/README.md) centraliza transporte, plazos y errores. Cada aplicación decide rutas, validación de negocio y presentación. | Una implementación por aplicación duplicaría estas reglas. Fetch inyectable permite simular fallos sin cambiar los endpoints de producción.                                                       |
| Cada operación puede publicar su estado mediante suscripciones.                                                                                           | Las promesas directas bastan para peticiones puntuales. El recurso evita repetir el control de respuestas fuera de orden a cambio de gestionar la baja al desmontar la vista.                     |

En una consulta, el Shell interpreta la URL y monta los paneles. React solicita la cuenta y Vue consulta los movimientos y filtra los de esa cuenta. Tras confirmar un registro, Vue comunica el identificador mediante `registered(accountId)`. El Shell coordina la navegación y los consumidores vuelven a leer el estado de la API. La librería desconoce las reglas del saldo.

**Cómo distinguir dos fallos.** Si un remoto no se descarga, el Shell ofrece reintentar su carga y el panel sano puede seguir visible. Si se cargó el módulo y falla el GET, el consumidor muestra el error de la consulta. Cancelar una petición al salir de una vista no revierte una escritura ya recibida. Ante un resultado incierto, consulta los movimientos antes de volver a registrar.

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

En [GitHub Actions](https://github.com/jitrodriguez/bank-frontend-platform/actions/workflows/ci.yml), abre una ejecución satisfactoria del commit que quieras evaluar. En **Artifacts**, descarga **bank-http-client** y descomprime el ZIP. Instala el archivo `.tgz` interior siguiendo la [guía de instalación](packages/http-client/README.md#instalación). Los artefactos se conservan 14 días. Para reproducir el paquete desde ese commit usa `pnpm --filter @bank/http-client pack --pack-destination /tmp`.

El [workflow](.github/workflows/ci.yml) ejecuta **Verify monorepo** en las PR a main y en cada push a main. Comprueba también la selección de despliegues con Ruby. Solo tras verificar un push a main, **Deploy affected projects** selecciona los proyectos afectados. Los cambios exclusivos de documentación se omiten. Consulta la [guía de despliegue](deploy/README.md) para conocer la configuración y los límites de la demo.

## Evolución y límites

El cliente está en 0.3.0. Los parches de 0.x se reservan para correcciones compatibles. Una versión menor puede incorporar funciones o rupturas documentadas con su migración. La [política de compatibilidad](packages/http-client/README.md#compatibilidad-y-migración) y el [historial](packages/http-client/CHANGELOG.md) explican cómo evaluar una actualización. El contrato v1 de montaje de remotos evoluciona por separado. Una ruptura de ese contrato requiere coordinar el Shell y los remotos antes del despliegue.

El ejemplo usa datos ficticios y carece de autenticación bancaria. Como mejoras futuras, se podría añadir idempotencia del lado servidor para registros y paginación de movimientos para evitar descargar el listado completo. La [especificación 008](specs/008-http-client-developer-experience/spec.md) relaciona la documentación con los entregables de la prueba.
