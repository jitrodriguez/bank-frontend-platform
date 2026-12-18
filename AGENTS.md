# Guía de contribución

Trabaja desde la raíz con la versión de Node de `.nvmrc` y la de pnpm indicada en `package.json`. Instala con `pnpm install --frozen-lockfile`. Mantén TypeScript estricto y limita el cambio a los proyectos afectados.

## Cuándo escribir una especificación

Para una funcionalidad, un cambio de contrato público o un comportamiento con varias alternativas, revisa la [constitución](specs/constitution.md). Actualiza la especificación existente o copia los archivos de [plantillas](specs/templates/) a `specs/NNN-nombre/` con el siguiente número libre.

1. En `spec.md`, delimita el alcance y define requisitos FR y criterios observables AC antes de implementar.
2. En `plan.md`, concreta contratos, compatibilidad y estrategia de pruebas.
3. En `tasks.md`, relaciona cada AC con tareas y pruebas. Actualiza las referencias al implementar y enlaza la carpeta en la PR.

Para erratas, ajustes de formato o refactorizaciones internas sin cambio observable, basta con explicar el cambio y su verificación en la PR. Si documentas código previo, distingue lo comprobado de lo pendiente.

## Verificación

Ejecuta `pnpm check` (ESLint, Prettier y tipos), `pnpm build` y `pnpm -r run test`. Para aislar un proyecto usa `pnpm --filter <paquete> run test`. Indica cualquier comprobación pendiente y revisa **Verify monorepo** en GitHub Actions.
