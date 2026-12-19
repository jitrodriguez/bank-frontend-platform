# Tareas · 011 · Primera versión estable de @bank/http-client

[Especificación](spec.md) · [Plan](plan.md)

**Desglose aprobado.** Alcance autorizado de T-02 a T-13. El dictamen aplaza el salto a 1.0.0. Los controles locales y las comprobaciones pendientes se detallan a continuación.

## Evidencia de partida

La [ejecución 50410336869](https://github.com/jitrodriguez/bank-frontend-platform/actions/runs/50410336869) de `90f913e03545d0fe740f54d4625d942ef5be4230` pasó Verify monorepo, Shell, instalación externa y carga del artefacto `17277365979` para **0.3.0**. Su digest identifica el contenedor de Actions. No acredita el SHA-256 de un futuro archivo distribuido. Conservar la referencia aunque caduque el artefacto.

## Evaluación y preparación sin cambiar la versión

| Estado        | Tarea                                                                  | FR                  | AC           | Prueba o evidencia                                                                                                                                                                                                                      |
| ------------- | ---------------------------------------------------------------------- | ------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hecha         | T-01 · Comparar los tres canales y justificar GitHub Releases          | FR-05               | AC-07        | [Matriz aprobada](plan.md#distribución-comparada-ac-07). Revisión documental de los ocho criterios para los tres canales. El repositorio público permite instalar por URL y conservar el ámbito. La publicación depende de T-14 a T-17. |
| Hecha         | T-02 · Fijar la referencia 0.3.0 y preparar dos instalaciones aisladas | FR-01, FR-03        | AC-01        | P1. Registrar los dos SHA, versiones, herramientas, inventarios y sumas. Confirmar que cada import resuelve su propia instalación.                                                                                                      |
| Hecha         | T-03 · Comparar valores, declaraciones y compatibilidad de tipos       | FR-01, FR-03        | AC-01        | P1 sobre T-02. Adjuntar resultado por símbolo, pruebas positivas y negativas y diferencias en ambas direcciones.                                                                                                                        |
| Hecha         | T-04 · Contrastar el comportamiento de 001–003                         | FR-01               | AC-02        | P2 sobre T-02. Registrar resultados por escenario y reproducción de cada desviación.                                                                                                                                                    |
| Parcial · 008 | T-05 · Completar metadatos y licencia MIT del paquete                  | FR-03               | AC-05, AC-10 | P3. Confirmar titular y año, comprobar descripción, repositorio y directorio. Coordinar con 008 la inclusión del CHANGELOG sin duplicar cambios.                                                                                        |
| Hecha         | T-06 · Separar construcción e inspección del archivo                   | FR-03, FR-04, FR-06 | AC-05, AC-08 | P3 y P5. Aceptar una ruta exacta y rechazar inventarios inválidos. Demostrar que la verificación no vuelve a empaquetar.                                                                                                                |
| Hecha         | T-07 · Probar el archivo en un consumidor externo limpio               | FR-03, FR-04        | AC-05        | P3 tras T-06. Conservar árbol instalado, versiones de herramientas, compilación y salida del consumidor.                                                                                                                                |
| Parcial · CI  | T-08 · Verificar monorepo, Mock API, React y Vue                       | FR-04               | AC-06        | P4. Adjuntar cobertura, resultados de navegador e integración y enlace a Verify monorepo del SHA evaluado.                                                                                                                              |
| Hecha         | T-09 · Registrar procedencia en CI y simular la selección del archivo  | FR-06               | AC-08        | P5 tras T-06 y T-07. Comparar el manifiesto y las sumas con el resumen independiente de CI.                                                                                                                                             |
| Hecha         | T-10 · Probar rechazos, concurrencia y recuperación                    | FR-06, FR-07        | AC-09        | P6 tras T-09. Una causa observable por rechazo, cero escrituras y ninguna sustitución automática.                                                                                                                                       |
| Parcial · 008 | T-11 · Comprobar la integración de 008 y los controles de autorización | FR-03, FR-07        | AC-10        | P7. Registrar SHA integrado, ejemplos ejecutados desde el paquete y simulaciones de bloqueo. Diferenciar una simulación de la protección efectiva del entorno.                                                                          |
| Parcial · 008 | T-12 · Validar clasificación SemVer y migración                        | FR-01, FR-02        | AC-03, AC-04 | P8. Contrastar los tres ejemplos con la constitución y la política acordada en 008. Registrar efecto sobre los consumidores.                                                                                                            |
| Hecha         | T-13 · Emitir dictamen de aptitud o aplazamiento                       | FR-01, FR-02        | AC-03        | P8 con la evidencia de T-01 a T-12. Identificar bloqueos y comprobaciones pendientes. Un dictamen favorable requiere evidencia completa de esta etapa.                                                                                  |

La auditoría puede empezar antes de integrar 008. Repetir las pruebas afectadas sobre el mismo SHA después de cualquier cambio del paquete. Si falta evidencia, T-13 puede concluir con un aplazamiento. No corregir una incompatibilidad cambiando el contrato o los consumidores sin revisar antes el hallazgo.

## T-13 · Dictamen técnico

**Aplazar el salto a 1.0.0.** El contrato evaluado es compatible con 0.3.0. No se encontró una ruptura ni un defecto funcional bloqueante en las pruebas ejecutadas. La evidencia de integración exigida por AC-03 sigue incompleta. Se mantiene 0.3.0 en el commit local `3c2c3f5f179d7cb893103090c0e18e5569041b6a`, basado en `6f43c203124ed174c0a452490a8fabba9914acce`.

- **Para revisar el dictamen** faltan 008 integrada, su CHANGELOG en el archivo, la ejecución de sus ejemplos y la política final de deprecación. Repetir P1–P8 y comprobar Verify monorepo para la revisión conjunta. La [CI del último main consultado](https://github.com/jitrodriguez/bank-frontend-platform/actions/runs/50412751946) pasó antes de estos cambios. No hay ejecución remota de 011.
- **Para publicar** faltan además protección del entorno e inmutabilidad. La consulta de solo lectura a `environments` devolvió una lista vacía y `immutable-releases` devolvió `enabled: false`. No se modificó GitHub. La simulación nunca habilita la publicación. T-14 a T-17 siguen bloqueadas por las autorizaciones correspondientes.

### Evidencia local de T-02 a T-08

Node 22.23.1, pnpm 11.9.0 y TypeScript 5.9.3. Ambas revisiones se empaquetaron por separado y se instalaron con npm fuera del workspace. Para repetir P1, obtener el primer tarball desde una copia de `90f913e` con el lockfile congelado y ejecutar en la revisión evaluada (con Python 3.9 o posterior).

```sh
export RUNNER_TEMP="$(mktemp -d)"
export HTTP_REFERENCE="/ruta/absoluta/referencia/bank-http-client-0.3.0.tgz"
bash .github/verify-package.sh
python3 -B .github/test_http_package.py "$RUNNER_TEMP"/http-package/*.tgz
```

| Revisión | Inventario              | SHA-256 del tarball local                                          |
| -------- | ----------------------- | ------------------------------------------------------------------ |
| 90f913e  | 10 archivos             | `a19f545c00b7511c6b2d7620a48fd57ee376386a0de3c0c600c07e5a6c4eebf6` |
| 3c2c3f5  | 11 archivos, 8975 bytes | `ad42476e1d10f9008c50633f0472b9df1122a03af5da10f81ee88b17022f05d8` |

- **P1.** El diff recursivo de los cuatro JS y cuatro declaraciones instalados quedó vacío. Las dos resoluciones estrictas, NodeNext y Bundler, pasaron. Cada import resolvió en su consumidor externo.
- **P2.** Pasaron los mismos 46 casos directos en cada revisión. Sin desviaciones en los cuatro métodos, aislamiento, siete errores, cancelación, plazos ni recursos solapados. Se conserva el límite documentado de 204/205. El consumidor debe declarar `void` o una unión adecuada. El genérico no comprueba el JSON recibido.
- **P3.** Los únicos cambios en el paquete son metadatos y LICENSE MIT con titular confirmado, 2026 Juan Andres Rodriguez Canahuire. Se conservan la entrada ESM y las declaraciones. El árbol de ejecución solo contiene el cliente. Pasaron consulta, HTTP 422, recurso y ejemplo de Movimientos actual. El archivo de 0.3.0 aún carece de CHANGELOG. 008 conserva la responsabilidad de incluirlo en `files` y ampliar los ejemplos. Se conserva el comando documentado sin argumentos. Con ruta explícita, [el verificador](../../.github/http_package.py) prueba el archivo sin reconstruirlo.
- **P4.** Instalación congelada, check, build y pruebas recursivas satisfactorios. Pasaron 115 pruebas (cliente 63, Mock API 7, React 7, Vue 18 y Shell 20), incluidos 005 AC-03 y AC-04. Cobertura global de los cuatro módulos con 99,29 % de líneas, 96,93 % de ramas y 100 % de funciones. Tras instalar Chromium headless shell 1259 en un directorio temporal, pasaron 38 casos de navegador, incluida la selección de cuenta entre React y Vue. Falta confirmar el resultado en GitHub para 011.

| Símbolo comparado  | Resultado de P1 y P2                                                           |
| ------------------ | ------------------------------------------------------------------------------ |
| createHttpClient   | Misma fábrica y retorno ResourceHttpClient                                     |
| isHttpClientError  | Misma guarda y discriminación                                                  |
| HttpClientConfig   | Mismos campos de configuración y transporte                                    |
| RequestOptions     | Cabeceras, timeout y señal compatibles                                         |
| HttpClient         | Compila la implementación de cuatro métodos. Se rechaza el cuerpo incorrecto   |
| ResourceHttpClient | Se conserva la inferencia de resource                                          |
| HttpClientError    | Las siete variantes son compatibles. Acceso a status sin discriminar rechazado |
| Resource           | Argumentos y resultado de execute compatibles                                  |
| ResourceState      | Lectura compatible y escritura rechazada                                       |

### Evidencia de T-09 a T-12

- **P5 y P6.** [Cinco grupos de pruebas](../../.github/test_http_package.py) superados con el tarball local. El ensayo del manifiesto usó el SHA de implementación y valores ficticios de ejecución 51 e intento 2. Se conservó la suma del tarball y se contrastó el digest del ZIP simulado por separado. Se rechazaron inventario inválido, enlaces, duplicados, credencial ficticia, artefacto caducado, ambiguo, alterado o de otra revisión, PR y pasos fallidos u omitidos. Se simularon versión ocupada, tag previo, borrador y release repetida. La concurrencia real de Actions queda pendiente de comprobación.
- **P7.** El [flujo manual](../../.github/workflows/http-inspect.yml) solo selecciona y verifica con lectura. El [modelo de autorización](../../.github/http_selection.py) rechazó la ausencia real del CHANGELOG y los casos simulados de 008 ausente, ejemplos fallidos, versión incoherente, entorno desprotegido y permisos incompletos. No se ejecutó el flujo en GitHub ni se probaron ejemplos de 008 todavía inexistentes en main.
- **P8.** Conforme a la constitución, una corrección compatible desde 1.0.0 corresponde a 1.0.1, una ampliación compatible a 1.1.0 y retirar un tipo público a 2.0.0, aunque el JS permanezca idéntico. Exigir impacto, alternativa, deprecación y migración antes de retirarlo. Pendiente contrastar la política integrada de 008. El rango `^0.3.0` admite versiones desde 0.3.0 hasta antes de 0.4.0. Para Releases habrá que sustituir la referencia por la URL versionada del plan y renovar el lockfile. Los consumidores `workspace:*` conservan sus imports porque se mantienen el nombre y la entrada pública.

## Solo tras autorización expresa del cambio de versión

| Estado    | Tarea                                                              | FR                                | AC                                              | Prueba o evidencia                                                                                                                |
| --------- | ------------------------------------------------------------------ | --------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Bloqueada | T-14 · Aplicar la versión autorizada y coordinar la entrada de 008 | FR-01, FR-02, FR-03, FR-07        | AC-03, AC-10                                    | Tras T-13 favorable y permiso de versión, contrastar manifiesto, documentación instalada y notas mediante P7 y P8.                |
| Bloqueada | T-15 · Renovar la evidencia sobre el commit integrado en main      | FR-01, FR-03, FR-04, FR-06, FR-07 | AC-01, AC-02, AC-05, AC-06, AC-08, AC-09, AC-10 | Repetir P1 a P7 sobre T-14. Adjuntar la ejecución push, intento, ID, digests y simulación exacta que se someterán a autorización. |

## Solo tras autorización expresa de publicación

| Estado    | Tarea                                                   | FR                  | AC                  | Prueba o evidencia                                                                                                                               |
| --------- | ------------------------------------------------------- | ------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bloqueada | T-16 · Promover el archivo verificado a GitHub Releases | FR-03, FR-06, FR-07 | AC-08, AC-09, AC-10 | Tras T-15, repetir los controles P5–P7 y ejecutar P9 con autorización específica para credenciales, tag y release. Conservar aprobaciones y URL. |
| Bloqueada | T-17 · Verificar la descarga pública                    | FR-03, FR-04, FR-06 | AC-05, AC-08        | Tras T-16, comparar el SHA-256 de la descarga con el original de CI y repetir P3 sin credenciales. Registrar URL, suma y resultado.              |

## Pruebas reproducibles

Las siguientes son instrucciones para fases posteriores. Registrar para cada ejecución la tarea, SHA, entorno, comando o pasos, resultado esperado, resultado obtenido y enlace a la evidencia. Solo marcar una tarea como hecha al comprobar su resultado. Identificar por separado pruebas locales, CI, simulaciones y descarga pública.

### P1 · Contrato instalado

Desde dos copias limpias independientes de la referencia y la revisión evaluada, usar Node de `.nvmrc`, pnpm de `packageManager` y `pnpm install --frozen-lockfile`. Obtener un archivo por revisión con P3 o reutilizar el ya verificado para ese SHA. Instalar cada uno por separado fuera del workspace. Comprobar la ruta con `import.meta.resolve('@bank/http-client')`.

Enumerar las exportaciones ESM y contrastar los dos valores y siete tipos de AC-01 con el inventario de la especificación. Compilar los mismos casos con TypeScript estricto, ES2022, tipos web y combinaciones NodeNext/NodeNext y ESNext/Bundler de módulo y resolución. Verificar asignabilidad bidireccional, cliente de cuatro métodos e inferencia de recursos. Usar `@ts-expect-error` para cuerpo incompatible, acceso a status sin discriminar y escritura en el estado. Exigir resolución completa de las declaraciones desde la raíz pública.

### P2 · Comportamiento

Ejecutar `pnpm --filter @bank/http-client run test:client` y contrastar los mismos casos de [cliente](../../packages/http-client/test/client.test.ts), [errores](../../packages/http-client/test/error-handling.test.ts) y [recursos](../../packages/http-client/test/resource.test.ts) en ambas revisiones. Usar datos ficticios, transporte controlado y contador de envíos.

Cubrir GET, POST, PUT y DELETE, rutas, cabeceras, JSON y 204/205 con resultado undefined. Distinguir CONFIG síncrono y rechazos VALIDATION, HTTP, NETWORK, PARSE, ABORT y TIMEOUT. Verificar cero envíos con ruta inválida o señal precancelada, máximo uno en el resto, precedencia del timeout local y primera causa de finalización. Resolver dos ejecuciones en orden inverso, comprobar que solo la última actualiza el recurso y que un fallo conserva datos. Comprobar aviso inmediato y ausencia de avisos tras dos bajas.

### P3 · Empaquetado e instalación

Solo en la construcción, ejecutar `pnpm --filter @bank/http-client pack --pack-destination "$destino"` con un directorio temporal vacío. Para las verificaciones posteriores recibir el único archivo por ruta exacta. Inspeccionar con `tar -tvzf "$archivo"` antes de instalar. Contrastar package.json, README, LICENSE, CHANGELOG y los pares JS y declaraciones de index, errors, resource y transport. Aplicar a la referencia histórica el inventario original y documentar las diferencias. Rechazar en la candidata ausencias, archivos obsoletos, duplicados, rutas inseguras, enlaces, secretos, tests y scripts de desarrollo. Probar también copias ficticias con cada defecto.

En un directorio externo vacío con proyecto ESM, ejecutar `npm install --ignore-scripts --no-audit --no-fund "$archivo"` y `npm ls --all`. Verificar nombre, versión, licencia, procedencia, exports y types, sin enlaces al workspace ni dependencias de ejecución de frameworks o pruebas. Con TypeScript fijado fuera del workspace, compilar el consumidor de [verify-package.sh](../../.github/verify-package.sh) en modo estricto y ejecutar el JS. Esperar consulta correcta, HTTP 422 discriminado y recurso con estado y baja correctos.

### P4 · Calidad y consumidores

Desde la raíz con las versiones fijadas, ejecutar estos comandos en orden.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm -r run test
pnpm --filter @bank/shell exec playwright install chromium
pnpm --filter @bank/shell run test:e2e
```

Exigir todas las suites y todos los módulos distribuidos, con líneas, ramas y funciones globales ≥ 95 % cada una. En [Shell](../../apps/shell/e2e/) comprobar que seleccionar una cuenta en React actualiza Movimientos en Vue. En [Mock API](../../packages/http-client/test/integration/mock-api.test.ts) comprobar los casos 005 AC-03 y AC-04, un crédito y un refresco fallido seguido de reintento sin duplicar el POST. Contrastar con Verify monorepo del mismo SHA.

### P5 · Procedencia en modo de solo lectura

Calcular `shasum -a 256 "$archivo"` antes y después de P3. Simular el flujo manual desde main con respuestas de GitHub para un push propio, workflow esperado y Verify monorepo satisfactorio. Fijar versión, SHA completo, ejecución, intento, ID de artefacto y ambas sumas del resumen. Descargar por ID y cotejar el digest del contenedor por separado del SHA-256 del archivo. Comparar repositorio, nombre, versión, tamaño, archivo y procedencia del manifiesto con CI y el commit. El destino simulado de `http-client-vX.Y.Z` debe ser ese SHA. Exigir los mismos bytes y cero reconstrucciones.

### P6 · Rechazos y repetición

Variar un dato de P5 por caso con un cliente de GitHub simulado. Probar PR, repositorio ajeno, CI fallida, paso omitido, SHA, intento o versión diferentes, archivo ausente, caducado, ambiguo o alterado y tag discordante. Simular además dos solicitudes concurrentes de la misma versión, un borrador previo y una release existente. Verificar serialización por versión, motivo explícito y cero escrituras en rechazos. Una release idéntica solo permite lectura. Un borrador exige revisión y un archivo perdido exige nueva verificación y aprobación.

### P7 · Documentación y permisos

Comprobar en el SHA integrado y la instalación de P3 la presencia y coherencia de README, CHANGELOG, licencia y ejemplos acordados con 008. Compilar y ejecutar los ejemplos con datos ficticios. Simular por separado ausencia de 008, versión contradictoria, ejemplo fallido, entorno sin protección y falta de cada permiso. En todos esos casos impedir la publicación. Revisar que el modo predeterminado sea de lectura, las acciones estén fijadas por SHA y únicamente el trabajo protegido de publicación pueda escribir. Ninguna simulación usa credenciales de publicación.

### P8 · Decisión de estabilidad

Clasificar por separado una corrección compatible, una ampliación compatible y una retirada de tipo público sobre una hipotética 1.0.0. Esperar 1.0.1, 1.1.0 y 2.0.0 respectivamente. Para la retirada exigir deprecación según 008, impacto, alternativa y migración. Explicar por qué `^0.3.0` excluye 1.0.0, cómo fijar la URL de Releases y revisar el lockfile, y por qué `workspace:*` conserva los imports.

Registrar cada diferencia con reproducción, consumidores afectados, compatibilidad y carácter bloqueante. Aplazar ante rupturas sin acuerdo y migración, defectos bloqueantes o evidencia incompleta. Distinguir el dictamen técnico de los dos permisos posteriores.

### P9 · Publicación y descarga autorizadas

Revalidar la aprobación para versión, SHA y digest exactos, la revisión del entorno protegido, la inmutabilidad y la disponibilidad del archivo. Verificar el destino del tag, adjuntar al borrador los bytes originales, suma y manifiesto, enlazar CI y notas de 008 y comprobar adjuntos antes de publicar. No ejecutar código del paquete con permisos de escritura. Desde un entorno de solo lectura descargar el asset por la URL versionada del plan, comparar la suma original y repetir P3 sin empaquetar. Ante discrepancias registrar la incidencia y bloquear la recomendación de uso sin mover tags ni sobrescribir archivos.
