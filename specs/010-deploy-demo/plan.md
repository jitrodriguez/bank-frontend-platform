# Plan · Demo pública

[Especificación](spec.md) · [Tareas](tasks.md)

## Diseño

Cuatro proyectos Vercel independientes. Desplegar primero la API, después ambos remotos y finalmente el Shell. Generar artefactos estáticos con las direcciones HTTPS de cada dependencia, rutas SPA y CORS para los módulos. Mantener los orígenes locales en desarrollo. Solo datos ficticios, con advertencia visible en las interfaces.

Usar SQL transaccional en Turso para persistir entre instancias. Un contador local se perdería al escalar. Serializar la comprobación de cuota, alta y actualización en la misma transacción. Identificar la IP provista por Vercel mediante HMAC, expirar entradas antiguas. Reiniciar desde consola con credenciales y confirmación explícita. El modo local en memoria conserva las simulaciones.

## Contrato y compatibilidad

Conservar el JSON y los cinco endpoints de la API. Añadir HTTP 429 para cuota y 503 si no se puede completar la operación. No reintentar escrituras. Credenciales solo en backend. Sin cambio SemVer en el cliente HTTP. Los consumidores y el Shell conservan su contrato v1.

## Verificación

Validar transacciones y cuota en SQLite aislada y probar el flujo publicado con datos ficticios. Verificar estado compartido, recarga, carga cruzada y fallos de remoto. Ejecutar check, build y pruebas del monorepo.

## Publicación continua

El [workflow CI](../../.github/workflows/ci.yml) serializa las ejecuciones de main. Tras verificar el monorepo, compara HEAD con el último push exitoso del workflow en main. El [selector](../../deploy/affected.rb) recorre enlaces del workspace y dependencias del lockfile por aplicación. Se omiten los proyectos sin entrada desplegable. Primero se generan los artefactos y solo después se entrega VERCEL_TOKEN al paso de publicación. Se mantienen los dominios actuales y el reinicio manual.
