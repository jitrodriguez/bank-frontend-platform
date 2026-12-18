# Tareas · Movimientos en Vue

[Especificación](spec.md) · [Plan](plan.md)

| Estado | Tarea                      | FR                  | AC    | Prueba o evidencia            |
| ------ | -------------------------- | ------------------- | ----- | ----------------------------- |
| Hecha  | T-01 Lista                 | FR-01, FR-02        | AC-01 | Orden y monedas               |
| Hecha  | T-02 Detalle               | FR-01, FR-03        | AC-02 | Recarga e historial           |
| Hecha  | T-03 Recuperación          | FR-07               | AC-03 | GET por vista                 |
| Hecha  | T-04 Ausencias             | FR-02, FR-03, FR-07 | AC-04 | Vacío y 404                   |
| Hecha  | T-05 Validación            | FR-03, FR-04        | AC-05 | Campos e importes             |
| Hecha  | T-06 Bloqueo               | FR-04, FR-05, FR-06 | AC-06 | Contar POST                   |
| Hecha  | T-07 Alta autónoma         | FR-01, FR-06        | AC-07 | Recarga sin POST              |
| Hecha  | T-08 Alta integrada        | FR-02, FR-06        | AC-08 | Aviso, lista filtrada y saldo |
| Hecha  | T-09 Errores de alta       | FR-05               | AC-09 | 400 y desconexión             |
| Hecha  | T-10 Recuperación de lista | FR-05, FR-06, FR-07 | AC-10 | Fallo de GET tras alta        |
| Hecha  | T-11 Desmontaje            | FR-01, FR-02, FR-07 | AC-11 | Respuesta tardía              |

## Evidencia local

Los [diez casos de Vitest](../../apps/mfe-movements/test/movements.test.ts) usan el cliente público con transporte simulado. Pasaron las comprobaciones de estados de lectura, cambio de cuenta, importes, rechazo, desconexión y recuperación tras un alta. Los casos de navegador complementan estas pruebas.

### Chromium con la API simulada y compilaciones locales

1. **AC-01 y AC-02** — Con Vue autónomo y la API recién iniciada, abrir la raíz y buscar Depósito. Comprobar que solo aparezca el abono de US$ 100.00. Abrirlo, recargar y volver con Atrás. Se conservó la cuenta acc-2 en el detalle y se recuperó el listado.
2. **AC-06 y AC-07** — Introducir un cargo de 5.50 para acc-1 con concepto Café. Demorar la respuesta del POST 500 ms. Confirmar con doble clic a 1280 px y repetir con dos pulsaciones de Enter a 360 px. En ambos intentos se obtuvo exactamente un POST por alta, confirmación y una fila adicional persistente tras recargar. Las vistas de lista, detalle y registro no desbordaron el ancho.
3. **AC-08** — Con una nueva instancia de la API y las compilaciones de Shell, Cuentas y Movimientos en orígenes separados, abrir /movimientos/nuevo y registrar el mismo cargo una vez. Se mostró la confirmación en /cuentas/acc-1, saldo de S/ 1,244.50 en React y un único Café junto a Mercado en Vue. Se comprobó la ausencia de Depósito y un GET por panel. Se usaron copias locales de los otros worktrees, sin modificar sus archivos.

Repetir la integración al reunir las tres ramas. Consultar Verify monorepo en la PR para la verificación remota.
