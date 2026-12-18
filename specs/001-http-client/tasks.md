# Tareas · Cliente HTTP

[Especificación](spec.md) · [Plan](plan.md)

Las rutas de prueba reflejan la [migración 009](../009-vitest-typescript/tasks.md). La evidencia previa se conserva en [la revisión 8093a3f](https://github.com/jitrodriguez/bank-frontend-platform/blob/8093a3f/specs/001-http-client/tasks.md).

La [verificación inicial](https://github.com/jitrodriguez/bank-frontend-platform/actions/runs/50331264899) dejó tres casos pendientes de comprobar. La [PR #4](https://github.com/jitrodriguez/bank-frontend-platform/pull/4/checks) incorpora T-01, T-02 y T-08. Cada criterio se identifica en las [pruebas del cliente](../../packages/http-client/test/client.test.ts) o en el [consumidor externo](../../.github/verify-package.sh).

| Estado     | Tarea                                          | FR           | AC    | Prueba o evidencia                                                                                                              |
| ---------- | ---------------------------------------------- | ------------ | ----- | ------------------------------------------------------------------------------------------------------------------------------- |
| Verificada | T-01 · Verificar las dos formas de ruta        | FR-01        | AC-01 | Se comprueban las URL completas de ambas peticiones, con y sin barra inicial.                                                   |
| Verificada | T-02 · Rechazar destinos externos              | FR-01        | AC-02 | Con encabezados configurados, las tres rutas externas rechazan con TypeError y el transporte registra cero llamadas.            |
| Verificada | T-03 · Aislar encabezados                      | FR-02        | AC-03 | «preserva la ruta base» comprueba el reemplazo local y la restauración del valor web.                                           |
| Verificada | T-04 · Conservar opciones de PUT               | FR-02, FR-03 | AC-04 | «respeta Content-Type explícito» comprueba cuerpo, tipo, identidad de la señal y respuesta 205.                                 |
| Verificada | T-05 · Integrar los cuatro métodos             | FR-03        | AC-05 | «integra GET, POST, PUT y DELETE» ejecuta las solicitudes contra un servidor local.                                             |
| Verificada | T-06 · Evitar reintentos de registro           | FR-04        | AC-06 | «un POST fallido» registra un intento y verifica el rechazo con 503.                                                            |
| Verificada | T-07 · Instalar el paquete fuera del workspace | FR-05        | AC-07 | [Consumidor externo](../../.github/verify-package.sh) ejecutado en el paso Verify distributable HTTP client de la PR #4.        |
| Verificada | T-08 · Comprobar tipos de escritura en CI      | FR-05        | AC-08 | El consumidor compila un POST con importe numérico y exige un diagnóstico para el importe de texto mediante `@ts-expect-error`. |

Para reproducir los ocho criterios, ejecutar las [verificaciones del plan](plan.md#verificación) desde la raíz del repositorio.
