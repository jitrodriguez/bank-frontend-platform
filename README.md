# Juan Andres Rodriguez Canahuire

Prueba técnica para el puesto de Frontend Platform Engineering.

## Preparar el entorno

Usa Node.js 22.23.1 y pnpm 11.9.0. Desde la raíz del repositorio ejecuta

```sh
pnpm install --frozen-lockfile
pnpm -r list --depth -1
pnpm check
```

El workspace agrupa cuatro aplicaciones en `apps/` y la librería HTTP en `packages/http-client/`. Cada proyecto extiende la configuración estricta de TypeScript de `tsconfig.base.json`.

- `pnpm check` ejecuta ESLint, verifica el formato y comprueba los tipos.
- `pnpm format` aplica Prettier.
- `pnpm dev` y `pnpm build` delegan en los proyectos que ya definan esos scripts.

## Aplicación integrada

La [guía del Shell](apps/shell/README.md) explica cómo ejecutar Cuentas en React y Movimientos en Vue juntos o por separado, y cómo probar su integración con Playwright.

## Pruebas

Ejecuta `pnpm build` y `pnpm -r run test` desde la raíz. El cliente HTTP y la Mock API usan Vitest en Node. `pnpm check` comprueba también los tipos de las pruebas y sus auxiliares. El cliente genera sus declaraciones antes de verificar las importaciones del paquete.

- Para aislar el servidor, ejecuta `pnpm --filter @bank/mock-api run test`.
- Para probar el cliente, consulta los [comandos de pruebas y cobertura](packages/http-client/README.md). Las pruebas de integración necesitan acceso a localhost y arrancan sus propios servidores.
- Para repetir la comprobación de instalación externa en macOS o Linux, ejecuta `RUNNER_TEMP="$(mktemp -d)" bash .github/verify-package.sh`.
