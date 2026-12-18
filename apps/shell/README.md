# Shell de banca personal

Desde la raíz con Node 22.23.1 y pnpm 11.9.0, ejecutar `pnpm install --frozen-lockfile` y `pnpm build`. Para probar el conjunto compilado, abrir cuatro terminales en la raíz y ejecutar un comando en cada una.

```sh
pnpm --filter @bank/mock-api start
pnpm --filter @bank/mfe-accounts preview
pnpm --filter @bank/mfe-movements preview
pnpm --filter @bank/shell preview
```

Abrir [Cuentas](http://127.0.0.1:5173/cuentas) o [el detalle de Cuenta diaria](http://127.0.0.1:5173/cuentas/acc-1). El Shell carga React en el puerto 5174 y Vue en el 5175. El detalle combina el saldo de React y los movimientos filtrados de Vue. Desde [Movimientos](http://127.0.0.1:5173/movimientos) se puede registrar un cargo ficticio y comprobar el nuevo saldo. La API sirve datos ficticios en el 3001. Para comparar, [Cuentas autónoma](http://127.0.0.1:5174/cuentas) y [Movimientos autónomo](http://127.0.0.1:5175/movimientos) usan la misma API.

[remotes.json](public/remotes.json) define los orígenes de los remotos. Mientras Movimientos esté apagado, su panel muestra «Reintentar». Cuentas y el menú permanecen operativos. Las simulaciones de Movimientos se sirven únicamente dentro de Playwright.

## Verificación local

Cerrar los procesos anteriores para liberar los puertos. Después de compilar, ejecutar desde la raíz con Chrome instalado.

```sh
pnpm --filter @bank/shell run test
PLAYWRIGHT_CHANNEL=chrome pnpm --filter @bank/shell run test:e2e
```

Sin la variable de entorno, instalar primero Chromium con `pnpm --filter @bank/shell exec playwright install chromium`. Las pruebas usan la URL predeterminada de la API. Compilar ambos consumidores sin sobrescribir `VITE_API_BASE_URL`.

Los [casos de federación](e2e/federation.spec.ts) cargan las compilaciones reales y utilizan una API nueva por prueba. Incluyen una segunda compilación de Vue, servida por Playwright en el mismo origen para comprobar su actualización independiente. Los [casos de navegación](e2e/navigation.spec.ts) usan React y Vue reales con filas ficticias creadas en la API local. Los [casos de Cuentas](e2e/accounts.spec.ts) y [aislamiento](e2e/integration.spec.ts) conservan módulos simulados para controlar fallos y tiempos. La [evidencia de la 004](../../specs/004-shell-integration/tasks.md) distingue lo probado con cada configuración.
