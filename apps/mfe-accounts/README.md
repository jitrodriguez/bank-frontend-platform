# Cuentas · React

Desde la raíz, con Node 22.23.1 y pnpm 11.9.0, ejecuta `pnpm install --frozen-lockfile`. Inicia la API y la aplicación en terminales separadas.

```sh
pnpm --filter @bank/mock-api start
pnpm --filter @bank/mfe-accounts dev
```

Abre [Mis cuentas](http://127.0.0.1:5174/cuentas) o [el detalle de Ahorros](http://127.0.0.1:5174/cuentas/acc-2). La API predeterminada es `http://127.0.0.1:3001/api`. Para cambiarla, define `VITE_API_BASE_URL` al iniciar Vite o compilar. Solo se utilizan datos ficticios. El control de visibilidad afecta a la pantalla actual.

## Integración

Para probar la compilación, ejecuta `pnpm build` y luego `pnpm --filter @bank/mfe-accounts preview` con el puerto 5174 libre. Sirve el HTML en la raíz del origen y resuelve las rutas de Cuentas al HTML para admitir recargas.

El remoto ESM `http://127.0.0.1:5174/remoteEntry.js` expone `accounts/mount`. Exporta `contractVersion = 1` y `mount(container, context)`. El anfitrión pasa `mode: 'integrated'`, `pathname` con la ruta de lista o detalle, `navigate` y `signal`. La ruta determina la selección. Al cambiar de vista, aborta la señal y ejecuta la limpieza devuelta antes de montar de nuevo. El Shell gestiona el historial y el panel Vue por separado.

## Pruebas

Ejecuta `pnpm --filter @bank/mfe-accounts run test`. Consulta la [evidencia de la 006](../../specs/006-mfe-accounts/tasks.md) para reproducir la comprobación visual.
