# Movimientos · Vue 3

Desde la raíz con Node 22.23.1 y pnpm 11.9.0, ejecuta `pnpm install --frozen-lockfile`. En dos terminales inicia la [API ficticia](../mock-api/README.md) y Vue.

```sh
pnpm --filter @bank/mock-api start
pnpm --filter @bank/mfe-movements dev
```

Abre [el listado](http://127.0.0.1:5175/movimientos), busca por concepto y selecciona una fila para ver su detalle. En [Registrar](http://127.0.0.1:5175/movimientos/nuevo) elige una cuenta y cargo o abono. Se admiten punto o coma decimal y hasta dos decimales, sin separador de miles.

El cliente `@bank/http-client` utiliza `http://127.0.0.1:3001/api` por defecto. Para cambiar el origen define `VITE_API_BASE_URL` antes de arrancar o compilar. Las lecturas se hacen al entrar en la vista y al reintentar. La búsqueda filtra los resultados locales. Los registros de la API simulada se pierden al reiniciar el servidor.

Una confirmación pendiente bloquea el formulario. Si se interrumpe la conexión, usa «Volver a movimientos» para comprobar si el registro existe. La protección local cubre el formulario activo. La API simulada no garantiza idempotencia entre pestañas o sesiones.

## Integración

Para servir la compilación en lugar del servidor de desarrollo, ejecuta `pnpm build` y `pnpm --filter @bank/mfe-movements preview`. Sirve el HTML desde la raíz y resuelve las rutas de interfaz al HTML al recargar.

El remoto ESM `http://127.0.0.1:5175/remoteEntry.js` expone `movements/mount`, con `contractVersion = 1`. El Shell aporta el [contexto de montaje](src/index.ts), controla el historial y recibe `registered(accountId)` al confirmar el alta. En el detalle de cuenta filtra por la referencia recibida. Al salir, el anfitrión aborta la señal y ejecuta la limpieza. Una escritura ya recibida por el servidor puede completarse.

## Verificación

Ejecuta `pnpm --filter @bank/mfe-movements run test` y consulta los [escenarios de navegador](../../specs/007-mfe-movements/tasks.md).
