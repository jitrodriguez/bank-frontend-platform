# Tareas · Cliente HTTP

[Especificación](spec.md) · [Plan](plan.md)

La evidencia corresponde a las [pruebas de la PR #4 en ea27b9d](https://github.com/jitrodriguez/bank-frontend-platform/blob/ea27b9d18c0ee4bae7d3e73a7120db7cef347c74/packages/http-client/test/client.test.mjs) y su [ejecución de CI](https://github.com/jitrodriguez/bank-frontend-platform/actions/runs/50331264899). «Verificada» describe esa revisión del cliente, aún pendiente de integración en main.

| Estado     | Tarea                                          | FR           | AC    | Prueba o evidencia                                                                                                       |
| ---------- | ---------------------------------------------- | ------------ | ----- | ------------------------------------------------------------------------------------------------------------------------ |
| Pendiente  | T-01 · Verificar las dos formas de ruta        | FR-01        | AC-01 | En «preserva la ruta base», añadir la aserción sobre la URL de la segunda consulta.                                      |
| Pendiente  | T-02 · Rechazar destinos externos              | FR-01        | AC-02 | En «rechaza endpoints externos», configurar encabezados y comprobar TypeError además de la ausencia de llamadas.         |
| Verificada | T-03 · Aislar encabezados                      | FR-02        | AC-03 | «preserva la ruta base» comprueba el reemplazo local y la restauración del valor web.                                    |
| Verificada | T-04 · Conservar opciones de PUT               | FR-02, FR-03 | AC-04 | «respeta Content-Type explícito» comprueba cuerpo, tipo, identidad de la señal y respuesta 205.                          |
| Verificada | T-05 · Integrar los cuatro métodos             | FR-03        | AC-05 | «integra GET, POST, PUT y DELETE» ejecuta las solicitudes contra un servidor local.                                      |
| Verificada | T-06 · Evitar reintentos de registro           | FR-04        | AC-06 | «un POST fallido» registra un intento y verifica el rechazo con 503.                                                     |
| Verificada | T-07 · Instalar el paquete fuera del workspace | FR-05        | AC-07 | [Consumidor externo](../../.github/verify-package.sh) ejecutado en el paso Verify distributable HTTP client de la PR #4. |
| Pendiente  | T-08 · Comprobar tipos de escritura en CI      | FR-05        | AC-08 | Ampliar el consumidor externo con los dos casos del [plan](plan.md#verificación).                                        |

Al actualizar la PR #4, completar T-01, T-02 y T-08, volver a ejecutar todos los casos y enlazar la nueva evidencia.
