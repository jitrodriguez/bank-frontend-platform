# Tareas · Demo pública

[Especificación](spec.md) · [Plan](plan.md)

| Estado | Tarea                      | FR           | AC    | Evidencia                 |
| ------ | -------------------------- | ------------ | ----- | ------------------------- |
| Hecha  | T-01 Publicar consumidores | FR-01, FR-02 | AC-01 | Abrir URLs sin Shell      |
| Hecha  | T-02 Integrar Shell        | FR-01, FR-02 | AC-02 | Recargar cuenta           |
| Hecha  | T-03 Persistir             | FR-03        | AC-03 | Leer desde otra instancia |
| Hecha  | T-04 Atomicidad            | FR-03        | AC-04 | Fallo inducido            |
| Hecha  | T-05 Separar entornos      | FR-04        | AC-05 | Pruebas sin secretos      |
| Hecha  | T-06 Recuperar remoto      | FR-05        | AC-06 | Bloquear y reintentar     |
| Hecha  | T-07 Compartir demo        | FR-06        | AC-07 | Dos visitantes            |
| Hecha  | T-08 Limitar altas         | FR-07        | AC-08 | Dos IP y reloj controlado |
| Hecha  | T-09 Reiniciar             | FR-08        | AC-09 | Restaurar datos iniciales |

## Evidencia del 18 de diciembre de 2026

- AC-01, AC-02, AC-06 y AC-07 — En Chromium se abrieron [las interfaces públicas](../../deploy/README.md) por separado y se recargó /cuentas/acc-1 en el Shell. Al bloquear la entrada de Movimientos, Cuentas siguió disponible. Desbloquear y pulsar Reintentar recuperó Mercado. El formulario integrado registró un abono ficticio de 550 centavos con 201. Otra sesión vio el nuevo movimiento.
- AC-03 — El saldo de 124450 centavos y el débito persistieron tras volver a desplegar la función. El abono posterior restituyó el saldo de 125000.
- AC-04, AC-08 y AC-09 — [Pruebas de almacenamiento](../../apps/mock-api/test/turso.test.ts) ejecutadas con libSQL local aislado. Se indujo un fallo de actualización y se comprobaron dos IP y la expiración de la ventana. El reinicio se probó localmente, sin borrar la demo pública.
- AC-05 — Sin credenciales de Turso pasaron instalación congelada, check, build y 67 pruebas de esta rama. Se revisaron los tres artefactos web buscando indicadores de secretos y el aviso de demo. Tras integrar la 007 y la 009 se migraron las tres pruebas de Turso a Vitest. Pendiente repetir la integración tras fusionar la 004.

## T-10 · Publicación selectiva (FR-09, AC-10)

- [x] Añadir el job dependiente de Verify monorepo y las [pruebas de selección](../../deploy/affected.test.rb). Validar con actionlint.
- [ ] Tras integrar la 010 en main, verificar en Actions los proyectos seleccionados y contrastar sus despliegues de producción en Vercel.
