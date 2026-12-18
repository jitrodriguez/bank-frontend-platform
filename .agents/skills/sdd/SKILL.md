---
name: sdd
description: Guía el desarrollo por especificaciones en este monorepo. Úsala para definir, planificar, desglosar, implementar o verificar una funcionalidad por fases cuando el usuario solicite SDD.
---

# Desarrollo guiado por especificaciones

Trabaja desde la raíz. Lee `AGENTS.md`, `specs/constitution.md` y los documentos existentes de la funcionalidad. Usa las plantillas de `specs/templates/` para crear solo los documentos que correspondan a la fase actual.

## Elegir la fase

- Con `$sdd Error Handling`, empieza por **specify**. Si ya existe una especificación, resume su estado y pregunta qué fase retomar si no está claro.
- Con `$sdd plan Error Handling`, ejecuta solo la fase indicada. También se admiten `specify`, `tasks`, `implement` y `verify`.
- Acepta instrucciones en lenguaje natural. Si falta el nombre, hay varias carpetas posibles o una decisión cambia el contrato, consulta al usuario antes de asumir.
- Reutiliza las aprobaciones explícitas de la conversación. Si falta una aprobación necesaria, explica qué decisión queda pendiente. La existencia de un archivo por sí sola no demuestra aprobación. Respeta las fases que el usuario haya autorizado juntas.

## Fases

1. **specify** — Reutiliza la carpeta existente o elige el siguiente número libre en `specs/NNN-nombre/`. Define en `spec.md` el objetivo, los límites y requisitos FR con criterios AC observables en formato Given/When/Then. Incluye errores y casos límite. Conserva los identificadores existentes. Presenta las dudas concretas y solicita revisión de la especificación antes del plan.
2. **plan** — Con la especificación aprobada, compara alternativas y justifica la elección en `plan.md`. Detalla contrato público, compatibilidad, proyectos afectados y estrategia de pruebas. Presenta las decisiones para revisión antes de generar tareas.
3. **tasks** — Con el plan aprobado, crea o actualiza `tasks.md`. Para cada AC identifica la tarea, el FR y una prueba reproducible. Conserva la evidencia válida y señala lo pendiente. Espera autorización para escribir código.
4. **implement** — Implementa las tareas autorizadas junto con sus pruebas. Si cambia el comportamiento acordado, revisa primero la especificación con el usuario. Ejecuta la verificación y actualiza la evidencia en `tasks.md` según los resultados.
5. **verify** — Ejecuta las comprobaciones de `AGENTS.md`, contrasta los resultados con cada AC y confirma el CI si hay una PR. Cuando cambie el paquete, verifica también su instalación externa. Distingue pruebas locales, CI y comprobaciones pendientes. En una revisión de solo lectura, informa sin editar archivos.

Cierra cada fase con los archivos afectados, decisiones pendientes y el siguiente paso. No abras ni fusiones PR sin una solicitud que lo autorice.
