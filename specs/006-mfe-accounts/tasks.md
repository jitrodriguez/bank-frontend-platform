# Tareas · Cuentas en React

[Especificación](spec.md) · [Plan](plan.md)

| Estado | Tarea                    | FR                  | AC    | Prueba o evidencia           |
| ------ | ------------------------ | ------------------- | ----- | ---------------------------- |
| Hecha  | T-01 Listado autónomo    | FR-01, FR-02        | AC-01 | Listado y monedas            |
| Hecha  | T-02 Rutas y detalle     | FR-02, FR-03        | AC-02 | Selección, recarga y regreso |
| Hecha  | T-03 Estados del recurso | FR-04               | AC-03 | Espera y vacío               |
| Hecha  | T-04 Reintento           | FR-04               | AC-04 | Error 500 y foco             |
| Hecha  | T-05 Cuenta inexistente  | FR-03, FR-04        | AC-05 | Detalle 404                  |
| Hecha  | T-06 Cancelación         | FR-03, FR-04        | AC-06 | Respuesta tardía             |
| Hecha  | T-07 Montaje             | FR-01, FR-05        | AC-07 | Limpieza junto a otro panel  |
| Hecha  | T-08 Diseño adaptable    | FR-02, FR-03, FR-05 | AC-08 | Teclado a 360 y 1280 px      |

## Evidencia local

- AC-01 a AC-07 — [Pruebas del consumidor](../../apps/mfe-accounts/test/accounts.test.ts). Ejecutar `pnpm --filter @bank/mfe-accounts run test`. Pasaron los siete casos, incluido el rechazo de respuestas con un identificador distinto.
- AC-02 y AC-08 — Seguir el [arranque autónomo](../../apps/mfe-accounts/README.md) y abrir la raíz en Chromium a 360 y 1280 px. Alternar la visibilidad, avanzar con Tab a Ahorros y pulsar Enter. Recargar, volver al listado y usar Atrás. Se comprobó en desarrollo y en la compilación de producción que el foco era visible, el detalle conservaba la cuenta y no había desplazamiento horizontal.
- AC-07 — Desde una página en otro origen local con un panel adyacente, cargar la entrada ESM, inicializarla, solicitar `./mount` y montar `/cuentas/acc-1`. En Chromium se observó Cuenta diaria, versión 1 del contrato y el contenedor vacío tras la limpieza con el panel vecino intacto. Se utilizó un anfitrión de prueba. Pendiente repetir con el Shell y Vue reales.
- El flujo [Verify monorepo de la base](https://github.com/jitrodriguez/bank-frontend-platform/actions/runs/50388357438) pasó en main. Consultar la ejecución de la 006 en los controles de la PR.
