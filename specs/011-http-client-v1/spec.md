# 011 · Primera versión estable de @bank/http-client

**En revisión.** La candidatura a 1.0.0 y su publicación requieren decisiones separadas.

## Objetivo y alcance

Determinar si quienes integran el cliente pueden depender de su API a partir de 1.0.0 y obtener exactamente el paquete verificado. El resultado admisible incluye aplazar la estabilización con motivos reproducibles. Solo cabe corregir defectos bloqueantes tras revisar el impacto. Quedan fuera nuevas prestaciones, adaptadores, cambios de producto y despliegues.

008 mantiene los README, el CHANGELOG y la política de evolución. 011 contrasta esa política con el contrato y exige su cumplimiento al distribuir. No modifica 008. La auditoría puede avanzar en paralelo. Para publicar se exige un commit que integre la documentación acordada, incluida la entrada de la versión candidata, y evidencia renovada sobre ese commit.

### Evidencia de partida

En `origin/main` (`90f913e03545d0fe740f54d4625d942ef5be4230`), [Verify monorepo](https://github.com/jitrodriguez/bank-frontend-platform/actions/runs/50410336869) pasó en el push a main, incluidos Shell con React y Vue, instalación externa y carga del paquete. Es evidencia de 0.3.0. No se ha generado ni probado una candidata en esta fase.

- [Entrada pública](../../packages/http-client/src/index.ts) y contratos [001](../001-http-client/spec.md), [002](../002-error-handling/spec.md) y [003](../003-resource-state/spec.md). En ejecución se exportan `createHttpClient` e `isHttpClientError`. Los tipos son `HttpClientConfig`, `RequestOptions`, `HttpClient`, `ResourceHttpClient`, `HttpClientError`, `Resource` y `ResourceState`. La fábrica devuelve el cliente ampliado. Implementar solo los cuatro métodos sigue siendo válido para `HttpClient`.
- [Manifiesto](../../packages/http-client/package.json) ESM con una entrada raíz para importación y tipos, sin dependencias de ejecución. Declara solo `dist` en `files`. Faltan licencia, repositorio y descripción. El ámbito `@bank` no acredita por sí solo permisos de publicación. Debe comprobarse el contenido efectivo, especialmente el CHANGELOG de 008.
- [CI](../../.github/workflows/ci.yml) conserva el artefacto 14 días. [La comprobación externa](../../.github/verify-package.sh) instala el archivo con npm y compila con el TypeScript del repositorio. React y Vue usan `workspace:*`. Ninguna de estas comprobaciones acredita por sí sola la identidad de una futura descarga. No hay flujo de publicación de la librería por tag.
- El [README](../../packages/http-client/README.md) ya atribuye al consumidor la elección de `T`, incluido `void` para 204/205. [La lectura de respuestas](../../packages/http-client/src/errors.ts) devuelve `undefined` en esos estados. Es una limitación documentada. Ampliar todas las firmas a `T | undefined` rompería usos existentes con TypeScript estricto.

### Dictamen provisional y dudas

La adopción y la CI justifican evaluar 1.0.0. Según [SemVer](https://semver.org/lang/es/), 1.0.0 define la API pública estable. El salto puede conservar íntegra la API de 0.3.0. Quedan pendientes la comparación del paquete real, la integración de 008 y la trazabilidad hasta el canal elegido.

1. ¿Se ratifica la entrada raíz ESM actual con Fetch y tipos web, manteniendo el genérico como contrato declarado por el consumidor y sin prometer CommonJS ni subrutas?
2. ¿Basta para la prueba técnica una descarga instalable por URL desde GitHub Releases o se exige instalar por nombre y versión desde un registro? ¿Qué visibilidad necesita el evaluador?
3. ¿Qué licencia o condiciones de uso están autorizadas para redistribuir el paquete? No se presupone autorización pública.

## Requisitos funcionales

- **FR-01** — Inventariar valores, tipos, entradas, resultados, errores y efectos observables de 0.3.0 frente a la candidata. Clasificar cada diferencia por compatibilidad, impacto, evidencia y carácter bloqueante.
- **FR-02** — Emitir una decisión motivada de aptitud o aplazamiento. Aplicar las reglas de versión de la [constitución](../constitution.md) y la política acordada en 008 a cada cambio, incluida la migración desde 0.x.
- **FR-03** — Verificar identidad, metadatos, contenido y resolución de JavaScript y declaraciones del archivo distribuible. Mantener independencia de frameworks.
- **FR-04** — Acreditar compatibilidad con ambos consumidores, la Mock API y un proyecto TypeScript limpio ajeno al monorepo.
- **FR-05** — Comparar los tres canales de distribución y justificar una recomendación viable para la audiencia autorizada.
- **FR-06** — Exigir que la propuesta de automatización con GitHub Actions vincule versión, tag, release y archivo a una ejecución satisfactoria del commit exacto de main. Impedir sustituciones y duplicados.
- **FR-07** — Condicionar la publicación a la integración de 008 y a autorización explícita. Poder evaluar la candidatura sin credenciales de publicación ni efectos externos.

## Criterios de aceptación

### AC-01 · Superficie pública (FR-01, FR-03)

- **Given** — La referencia 0.3.0 y el paquete candidato instalados por separado.
- **When** — Se comparan exportaciones reales, declaraciones transitivas y usos válidos e inválidos con TypeScript estricto.
- **Then** — Cada símbolo inventariado tiene un resultado. Compilan el cliente de cuatro métodos y los recursos inferidos. Se rechazan cuerpos incompatibles y acceso a `status` sin discriminar el error. Ningún import requiere acceder a fuentes internas.

### AC-02 · Comportamiento y fallos (FR-01)

- **Given** — Los escenarios de 001–003 con datos ficticios.
- **When** — Se contrastan GET, POST, PUT y DELETE, rutas, cabeceras, serialización, 204/205, JSON inválido, cancelación, vencimiento y ejecuciones solapadas.
- **Then** — Se conserva el resultado esperado de cada escenario, incluidas las siete categorías de error, cero envíos ante validación fallida o señal ya cancelada y ningún reintento automático. Solo la última ejecución actualiza el recurso, el fallo conserva datos y la baja detiene avisos. Toda desviación tiene reproducción e impacto documentados.

### AC-03 · Aptitud y evolución (FR-01, FR-02)

- **Given** — La comparación completa, la evidencia de calidad y el dictamen de distribución.
- **When** — Se evalúa la transición desde 0.3.0.
- **Then** — Se justifica qué se garantiza desde 1.0.0 y cómo actualizar dependencias que admiten solo 0.3.x. Una ruptura sin acuerdo y migración, un defecto bloqueante o evidencia incompleta aplazan la decisión favorable. Se distingue aptitud técnica de autorización para publicar.

### AC-04 · Clasificación posterior (FR-02)

- **Given** — Tres cambios independientes sobre 1.0.0.
- **When** — Se clasifica una corrección compatible, una ampliación compatible o la eliminación de un tipo público.
- **Then** — Corresponden respectivamente 1.0.1, 1.1.0 y 2.0.0. La retirada exige impacto, alternativa, migración y la deprecación que acuerde 008. Una ruptura de tipos cuenta aunque el JavaScript sea idéntico.

### AC-05 · Archivo instalable (FR-03, FR-04)

- **Given** — Un único `.tgz` candidato y un directorio vacío fuera del workspace.
- **When** — Se inspecciona el archivo, se instala sin scripts y se compila y ejecuta un consumidor ESM estricto con herramientas identificadas.
- **Then** — Nombre, versión, procedencia, condiciones de uso, `exports`, `types`, JS y declaraciones concuerdan. Funcionan una consulta, un error HTTP y un recurso sin enlaces locales, frameworks ni herramientas de prueba en ejecución. Faltantes, archivos antiguos, secretos, tests o scripts de desarrollo en el archivo impiden aceptarlo.

### AC-06 · Consumidores y calidad (FR-04)

- **Given** — El mismo commit candidato con Node y pnpm fijados en el repositorio.
- **When** — Se revisan check, build, pruebas recursivas, integración [005](../005-http-client-integration/spec.md), Shell en navegador y Verify monorepo.
- **Then** — Todo pasa. Cuentas en React permite seleccionar una cuenta y Movimientos en Vue refleja la selección. Se comprueba el registro y refresco sin duplicar escrituras. La cobertura global alcanza al menos 95 % por separado en líneas, ramas y funciones con todos los módulos presentes.

### AC-07 · Canal viable (FR-05)

- **Given** — GitHub Releases con archivo `.tgz`, GitHub Packages y npm público.
- **When** — Se evalúan con la misma audiencia y restricciones.
- **Then** — Para cada canal constan instalación, acceso de lectura, permisos de escritura, titularidad del ámbito, visibilidad, permanencia, integridad y coste operativo. Se explica la elección y qué condiciones pendientes impiden usarla.

### AC-08 · Identidad verificable (FR-06)

- **Given** — Un push verificado a main y su archivo probado externamente.
- **When** — Se simula la selección para un tag que identifica paquete y versión.
- **Then** — Se puede rastrear el resultado hasta SHA, ejecución, artefacto y SHA-256 del propio `.tgz`. El tag resuelve al mismo commit y la versión coincide con el manifiesto. Se conserva el archivo probado sin reconstruirlo. Tras una publicación autorizada, la descarga debe reproducir el digest y superar AC-05.

### AC-09 · Fallo y repetición (FR-06, FR-07)

- **Given** — CI fallida o de otra revisión, artefacto caducado, ambiguo o alterado, tag discordante o versión ya distribuida.
- **When** — Se simula la publicación o su reintento.
- **Then** — Se informa el motivo sin sobrescribir ni duplicar una versión. Un archivo ausente exige nueva verificación. Nunca se sustituye por el último artefacto disponible de otra revisión.

### AC-10 · Documentación y autorización (FR-03, FR-07)

- **Given** — Una candidata técnicamente viable.
- **When** — Se comprueban el commit integrado, el README y CHANGELOG instalados, sus ejemplos y las autorizaciones.
- **Then** — Si falta 008, hay contradicciones de versión o fallan los ejemplos, la publicación queda bloqueada. Sin permiso explícito para cada acción no se crean tags ni releases, no se publica en registros ni se emplean credenciales de publicación. Aprobar esta especificación solo permite pasar a la revisión del plan.
