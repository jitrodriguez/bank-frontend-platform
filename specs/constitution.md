# Principios de desarrollo

- **Comportamiento verificable.** Cada requisito funcional (FR) tiene al menos un criterio de aceptación (AC) con contexto, acción y resultado observable. Conserva sus identificadores al revisar la especificación.
- **Independencia.** La librería compartida funciona sin React, Vue ni el shell. Mantén los adaptadores de interfaz en las aplicaciones. Consume el paquete mediante sus exportaciones públicas.
- **Contrato público.** Describe entradas, salidas, tipos TypeScript, errores y efectos observables. Comprueba que el JavaScript y las declaraciones publicados coincidan con el contrato.
- **Compatibilidad.** Para una API estable, aplica SemVer. Usa PATCH para correcciones compatibles, MINOR para ampliaciones compatibles y MAJOR para rupturas. Documenta el impacto en consumidores y la migración ante una ruptura. En 0.x explicita cualquier incompatibilidad.
- **Evidencia.** Vincula cada AC con una tarea y una prueba reproducible. Cubre fallos y límites relevantes con datos ficticios. Si la prueba es manual, registra pasos, resultado esperado y resultado obtenido. Verifica la CI antes de fusionar y, cuando cambie el paquete distribuible, comprueba su instalación en un consumidor externo.
