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

## Regreso contextual

- T-12 · FR-08 y FR-09, AC-12. Probar origen de cuenta, búsqueda, posición y filtro.
- T-13 · FR-08 y FR-09, AC-13. Comprobar enlace, Atrás y Adelante en ambos modos.
- T-14 · FR-08 y FR-10, AC-14. Verificar entrada directa y contexto inválido y filtros sensibles.
- T-15 · FR-09, AC-15. Demorar la respuesta y contar las solicitudes por regreso.

### Verificación de T-12 a T-15

- [Pruebas de Movimientos](../../apps/mfe-movements/test/movements.test.ts) · AC-12 a AC-15 cubren la delegación al Shell, el historial autónomo, la compatibilidad v1, los estados inválidos, la espera del GET, el límite de scroll y el desmontaje.
- Chromium local con Vue y React compilados y el Shell 004 en un directorio temporal. Simular 120 movimientos de dos cuentas y demorar el listado 200 ms. Buscar «Mer», centrar la fila 13, abrirla y recargar el detalle. Usar el enlace, Adelante y Atrás. Repetir en ambas cuentas y volver a acc-1 con «Café». Verificar también el acceso directo en ambos modos.
- Se recuperaron el filtro y la posición en cada regreso. Cada recorrido produjo tres GET de listado, uno inicial y uno por cada regreso. El detalle directo volvió al listado general. Pasaron pnpm check, pnpm build y pnpm -r run test. Pendiente de verificar en Vercel tras integrar ambas ramas.
