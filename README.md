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
- `pnpm dev` y `pnpm build` delegan en los proyectos que ya definan esos scripts. En esta etapa solo están configuradas las comprobaciones estáticas.
