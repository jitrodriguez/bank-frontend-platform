# 008 · Documentación de la plataforma y adopción de @bank/http-client

**Especificación aprobada** · [Plan aprobado](plan.md) · [Tareas](tasks.md)

## Objetivo y alcance

Quien evalúa la plataforma debe poder entender las decisiones de arquitectura, ejecutar el sistema completo o cada consumidor por separado y encontrar evidencia de los cuatro entregables del caso técnico. Quien adopta la librería debe poder instalarla fuera del monorepo, hacer una consulta y un registro, interpretar fallos y evaluar una actualización sin leer sus fuentes.

Una misma PR cubrirá los entregables «Paquete distribuible y documentación de instalación e integración» y «README con decisiones arquitectónicas, instrucciones de ejecución y estrategia de evolución». También comprobará el repositorio con los dos consumidores funcionales y las pruebas automatizadas con su pipeline CI/CD.

Se conserva la API de `@bank/http-client` 0.3.0. Quedan fuera cambios funcionales en las aplicaciones, crear una versión nueva, publicar en un registro o desplegar de nuevo la demo. Las instrucciones operativas detalladas seguirán en las guías existentes.

### Base comprobada en main, commit 90f913e

- El [README raíz](../../README.md) ya incluye preparación, pruebas y un enlace al [Shell](../../apps/shell/README.md). Faltan una visión de la arquitectura, sus alternativas y la estrategia de evolución.
- [Cuentas en React](../../apps/mfe-accounts/src/index.ts) y [Movimientos en Vue](../../apps/mfe-movements/src/Panel.vue) ya consumen la librería y observan recursos. Las guías de [Cuentas](../../apps/mfe-accounts/README.md), [Movimientos](../../apps/mfe-movements/README.md), [Mock API](../../apps/mock-api/README.md) y [despliegue](../../deploy/README.md) están en el repositorio.
- La [guía del paquete](../../packages/http-client/README.md) consulta `/accounts/1`, pero la [Mock API](../../apps/mock-api/src/server.ts) define `acc-1`. La guía debe usar `/accounts/acc-1`. El servidor admite GET y POST para los flujos bancarios.
- La [verificación externa](../../.github/verify-package.sh) ya instala el paquete y comprueba el ejemplo de Movimientos. La [CI de referencia](https://github.com/jitrodriguez/bank-frontend-platform/actions/runs/50410336869) superó la verificación y el despliegue. Al cierre habrá que comprobar el commit de la PR documental y sus ejemplos.
- La [constitución](../constitution.md) y los planes de [REST](../001-http-client/spec.md), [errores](../002-error-handling/spec.md) y [recursos](../003-resource-state/spec.md) recogen decisiones de compatibilidad. Las pruebas de [calidad](../005-http-client-integration/spec.md) usan actualmente [Vitest y TypeScript](../009-vitest-typescript/spec.md).

### Historial comprobado para el CHANGELOG

Cada enlace identifica el cambio de versión en `packages/http-client/package.json`. La publicación en un registro se acredita por separado.

| Versión | Cambio                    | Commit                                                                                                              |
| ------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 0.1.0   | Cliente REST tipado       | [`2821bb4`](https://github.com/jitrodriguez/bank-frontend-platform/commit/2821bb4f4be0a17f250cddb7b47cad4f652e9b2a) |
| 0.2.0   | Errores tipados y timeout | [`5446b1d`](https://github.com/jitrodriguez/bank-frontend-platform/commit/5446b1d3a16d8b69aa5c3537a9a5a6fe8afc0478) |
| 0.3.0   | Estado por recurso        | [`cf56ff8`](https://github.com/jitrodriguez/bank-frontend-platform/commit/cf56ff875f765eec254b6207cc7a8beb8b2bfbd1) |

### Decisiones aprobadas

- **D1 · Distribución acordada.** El README raíz orienta a quien evalúa la plataforma. El README de la librería explica su adopción y migraciones. `packages/http-client/CHANGELOG.md` recoge la evolución real y debe ser accesible desde el paquete instalado.
- **D2 · Ejemplos.** Documentar las integraciones reales en React y Vue y conservar un inicio rápido TypeScript sin framework. Para PUT y DELETE se usará un transporte inyectado que permita ejecutar ambos ejemplos sin ampliar la Mock API.
- **D3 · Evolución.** La constitución ya exige explicar las incompatibilidades en 0.x y aplicar SemVer a la API estable. El README recogerá las siguientes garantías adicionales. Reservar los parches como 0.3.1 para correcciones compatibles y pasar a la siguiente versión menor, por ejemplo 0.4.0, para ampliaciones o rupturas. Cada ruptura debe incluir una alternativa y pasos de migración. Para 1.0, exigir contrato documentado, adopción comprobada en los dos consumidores y pruebas de compatibilidad satisfactorias. A partir de 1.0, anunciar la deprecación y ofrecer una alternativa al menos una versión menor antes de retirar una API en una versión mayor.

## Requisitos funcionales

- **FR-01** — El README raíz debe explicar cómo preparar el entorno, ejecutar la Mock API, compilar, probar y obtener el paquete. Debe justificar el uso de Fetch inyectable, la separación de transporte, errores y estado, y la responsabilidad del consumidor sobre dominio, rutas y refrescos.
- **FR-02** — La guía del paquete debe permitir el uso desde el workspace y desde un proyecto TypeScript ESM externo mediante un archivo `.tgz`. Debe indicar los requisitos de ejecución, el origen del archivo y cómo importar solo la entrada pública. La instalación externa debe poder seguirse sin resolver rutas internas del monorepo.
- **FR-03** — La referencia debe cubrir la fábrica, las opciones globales y locales, GET, POST, PUT y DELETE, tipos de respuesta y cuerpo, límites de la validación, destinos permitidos, JSON y respuestas sin contenido. Debe indicar el entorno y resultado esperado de cada ejemplo.
- **FR-04** — La guía debe mostrar cómo clasificar los errores desde `unknown`, distinguir cancelación y timeout y usar recursos con carga, conservación de datos y baja. Debe explicar qué ocurre con resultados obsoletos y cómo recuperar una lectura sin duplicar una escritura confirmada.
- **FR-05** — La documentación debe permitir decidir si una actualización requiere cambios en los consumidores. Debe incluir política de versiones, deprecaciones, migración, criterios para 1.0 y un historial verificable de 0.1.0, 0.2.0 y 0.3.0.
- **FR-06** — Los ejemplos identificados como ejecutables deben poder comprobarse a partir del texto de la guía con TypeScript estricto y el paquete instalado. La verificación debe detectar errores de tipos y diferencias entre el resultado descrito y el observado. Los ejemplos ilustrativos deben distinguirse de los verificados.
- **FR-07** — El README raíz debe presentar el objetivo, el mapa del repositorio y un diagrama con el Shell, los dos consumidores, el contrato de montaje, la librería y la API. Debe explicar las responsabilidades, alternativas, costes, límites y mejoras futuras, y resumir la evolución del cliente y la compatibilidad del contrato de montaje.
- **FR-08** — La guía raíz debe permitir ejecutar desde cero la Mock API, cada consumidor autónomo y el Shell con ambos remotos, indicando qué procesos necesita cada modo. Debe enlazar las guías existentes y las demos comprobadas, diferenciando los datos locales de los públicos compartidos.
- **FR-09** — La guía de la librería debe enlazar las integraciones reales y explicar cómo cada consumidor configura el cliente, usa los recursos y libera la suscripción. El historial debe distinguir 0.1.0 (REST), 0.2.0 (errores) y 0.3.0 (estado por recurso), con el hash corto y un enlace permanente al commit que introdujo cada versión.
- **FR-10** — El README raíz debe explicar pruebas, cobertura, CI/CD y obtención del artefacto. Al cierre se debe contrastar cada entregable con evidencia reproducible, separando resultados locales, CI de la PR, despliegue de main y comprobaciones pendientes.

## Criterios de aceptación

### AC-01 · Entrada desde el repositorio (FR-01, FR-02)

- **Given** — Una copia limpia, las versiones fijadas de Node y pnpm y ninguna aplicación iniciada.
- **When** — Un desarrollador sigue el README raíz y la guía enlazada para instalar, compilar, iniciar la Mock API y probar el cliente.
- **Then** — Encuentra comandos válidos desde la raíz, reconoce qué proceso debe dejar activo y puede localizar las pruebas, el paquete generado y el resultado de CI. Los enlaces resuelven sin depender de ramas de trabajo.

### AC-02 · Instalación independiente (FR-02, FR-06)

- **Given** — Un proyecto ESM fuera del workspace, el archivo de la versión 0.3.0 y la Mock API disponible en la dirección indicada.
- **When** — Se instala el archivo, se compila el inicio rápido y se ejecuta la consulta de cuentas.
- **Then** — La importación pública resuelve JavaScript y declaraciones. La lista contiene `acc-1` y el detalle coincide con esa cuenta. El consumidor no necesita React, Vue, el shell ni los fuentes del paquete.

### AC-03 · Operaciones y configuración (FR-03, FR-06)

- **Given** — Los ejemplos de las cuatro operaciones con datos ficticios, un encabezado global y una sustitución local.
- **When** — Se ejecutan GET y POST contra la Mock API y PUT y DELETE con el transporte de prueba indicado en la guía.
- **Then** — El GET entrega la cuenta esperada y el POST devuelve un movimiento con identificador. El transporte de prueba observa métodos, rutas y cuerpo según corresponda. La sustitución del encabezado afecta a una sola petición y una respuesta 204 devuelve `undefined`.

### AC-04 · Diagnóstico de fallos (FR-03, FR-04, FR-06)

- **Given** — Un consumidor que captura valores `unknown`, una cuenta inexistente y una petición con señal ya cancelada.
- **When** — Se ejecuta el ejemplo de manejo de errores y se consulta la referencia de categorías.
- **Then** — El ejemplo identifica `HTTP` con estado 404 y código `ACCOUNT_NOT_FOUND` tras validar el cuerpo, y distingue `ABORT` de `TIMEOUT`. La referencia explica las siete categorías, cuándo puede haber datos sensibles en `data` o `cause` y por qué una escritura no se debe repetir a ciegas.

### AC-05 · Ciclo de vida y recuperación (FR-04, FR-06)

- **Given** — El ejemplo de Movimientos con dos recursos, una vista suscrita y un transporte controlado.
- **When** — Se confirma el POST, falla la siguiente lectura, se reintenta solo el GET y se da de baja la vista.
- **Then** — El registro sigue confirmado, la lista anterior permanece visible durante el fallo y la lectura posterior recupera los datos. Se observan tres GET y un POST en total. Tras la baja no se reciben más avisos. La guía explica por qué la baja no cancela el transporte ni evita escrituras duplicadas.

### AC-06 · Reutilización en otro dominio (FR-01, FR-04)

- **Given** — Un equipo que quiere consultar préstamos en otro framework.
- **When** — Consulta las decisiones de arquitectura y el ejemplo de adopción.
- **Then** — Puede identificar dónde definir tipos, endpoints y ciclo de vida de la vista, cuándo compartir una instancia y cuándo separarla por cuenta o sesión. La solución descrita usa la API pública existente sin modificar la librería.

### AC-07 · Migración desde versiones anteriores (FR-05)

- **Given** — Un consumidor de 0.1.0 que interpreta errores nativos y otro de 0.2.0 con un cliente anotado como `HttpClient`.
- **When** — Ambos revisan el historial y las instrucciones para adoptar 0.3.0.
- **Then** — El primero encuentra el cambio de clasificación de 0.2.0 y la migración a `isHttpClientError`. El segundo identifica cómo conservar sus promesas directas o acceder a `resource` mediante inferencia o `ResourceHttpClient`. El historial es accesible desde el paquete instalado.

### AC-08 · Política para futuros cambios (FR-05)

- **Given** — Una corrección compatible, una opción nueva y la retirada de un método público.
- **When** — Un mantenedor aplica la política documentada en 0.x y a partir de 1.0.
- **Then** — Puede justificar el incremento correspondiente en cada etapa, indicar cuándo anunciar una retirada, ofrecer una migración y enumerar las pruebas de compatibilidad exigidas antes de estabilizar el contrato. La guía distingue estas reglas futuras de las versiones ya disponibles.

### AC-09 · Detección de ejemplos desactualizados (FR-06)

- **Given** — La guía incluida en el paquete instalado y copias temporales con una ruta inexistente o un argumento de tipo incorrecto.
- **When** — Se ejecuta la comprobación de ejemplos que utiliza **Verify monorepo**.
- **Then** — Los ejemplos vigentes compilan y se ejecutan. Cada copia alterada falla con un diagnóstico que permite localizar el ejemplo. La comprobación falla también si desaparece un ejemplo obligatorio del README.

### AC-10 · Arquitectura y decisiones (FR-01, FR-07)

- **Given** — Una persona que abre el repositorio por primera vez.
- **When** — Sigue el diagrama y las referencias del README raíz.
- **Then** — Puede seguir una consulta desde cada vista hasta la API y el refresco tras un registro. Identifica quién controla navegación, carga de remotos y datos. Puede explicar la elección de federación frente a composición local y del cliente compartido frente a duplicar lógica, sus costes y qué ocurre si falla un remoto. Las mejoras pendientes se distinguen de las capacidades disponibles.

### AC-11 · Ejecución local y consumidores independientes (FR-07, FR-08)

- **Given** — Una copia limpia y los requisitos documentados.
- **When** — Se siguen por separado las instrucciones de la Mock API, Cuentas, Movimientos y la ejecución integrada con el Shell.
- **Then** — Se identifican directorio, orden, terminales, puertos y rutas. La API responde por sí sola. Con ella, Cuentas lista y abre un detalle mostrando carga y error en escenarios controlados. Movimientos lista, abre un detalle y registra un movimiento ficticio. Ambos funcionan sin el Shell. En modo integrado se comprueba el saldo tras el registro. La guía explica qué panel necesita cada remoto.

### AC-12 · Enlaces y demostración pública (FR-06, FR-08)

- **Given** — Los enlaces de las guías del repositorio, del paquete instalado y de la demo.
- **When** — Se comprueban destinos y anclas y se abren Shell, Cuentas, Movimientos y la consulta de cuentas de la API pública.
- **Then** — Cada enlace llega al contenido anunciado. Para interfaces se comprueba la vista renderizada, además del estado HTTP. Para la API se comprueba el JSON. Se documentan fecha y límites de la comprobación. Las escrituras de prueba se realizan en local. Si un destino no está disponible se identifica como pendiente.

### AC-13 · Adopción real e historial (FR-02, FR-05, FR-09)

- **Given** — El paquete instalado fuera del workspace y los dos consumidores de la revisión evaluada.
- **When** — Se siguen los enlaces de integración y se contrasta el historial con el contrato de cada versión.
- **Then** — Se localizan en React y Vue la creación del cliente, consulta, suscripción y baja, y en Movimientos la escritura. Los enlaces externos funcionan sin archivos vecinos del monorepo. En las tres entradas, el hash corto abre el commit cuyo diff cambia la versión del paquete al número indicado. El historial identifica las migraciones reales y evita atribuir publicaciones en registros sin evidencia.

### AC-14 · Comprobación de los cuatro entregables (FR-06, FR-10)

- **Given** — El commit candidato y los resultados de verificación de la PR.
- **When** — Se sigue el README para repetir pruebas, consultar cobertura, recuperar el artefacto de GitHub Actions y probar su instalación.
- **Then** — Se registra evidencia para cada entregable de la tabla. La guía diferencia las pruebas de Vitest de las de Playwright, los mínimos de cobertura del cliente y los pasos de CI propios de una PR frente al despliegue selectivo desde main. Si falta evidencia se indica expresamente.

| Entregable del caso                                               | Evidencia requerida al cierre                                                                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Repositorio y dos consumidores funcionales                        | Commit, guías de ejecución y resultados de los flujos autónomos e integrados de AC-11.                                               |
| Pruebas automatizadas y pipeline CI/CD                            | Comandos, resultados, cobertura medida, ejecución de **Verify monorepo** y referencia al último despliegue comprobado.               |
| Paquete distribuible y documentación de instalación e integración | Artefacto `bank-http-client`, versión, instalación externa y ejemplos ejecutados de AC-02 a AC-05 y AC-13.                           |
| README con decisiones, ejecución y evolución                      | Diagrama, alternativas, instrucciones, enlaces comprobados y política de compatibilidad y migración de AC-07, AC-08 y AC-10 a AC-12. |
