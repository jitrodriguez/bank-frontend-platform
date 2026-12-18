# Plan · Documentación de la plataforma y adopción de @bank/http-client

[Especificación 008 aprobada](spec.md) · **Plan aprobado** · [Tareas](tasks.md)

## Diseño

La rama `docs/http-client-developer-experience` parte de `main` en `90f913e`. Una PR reunirá la documentación para evaluar la plataforma y la guía para integrar la librería. La publicación de 1.0.0 se gestiona por separado. La 008 documenta los criterios de estabilización y mantiene la versión 0.3.0.

### Recorridos de lectura

| Destino                                                    | Pregunta que resuelve                     | Contenido y límites                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [README raíz](../../README.md)                             | ¿Qué se construyó y cómo lo compruebo?    | Objetivo, acceso a demos, requisitos, arranque desde cero, mapa del repositorio, diagrama, decisiones y alternativas, pruebas, artefacto, despliegue, compatibilidad, límites y mejoras futuras.                                                                                                                                                  |
| [README del cliente](../../packages/http-client/README.md) | ¿Cómo lo uso en mi proyecto?              | Instalación e inicio rápido antes de las pruebas. Configuración, API pública, ejemplos ejecutables, errores, recursos, adopción en React y Vue, migraciones y diagnóstico.                                                                                                                                                                        |
| `packages/http-client/CHANGELOG.md`                        | ¿Qué cambió en cada versión?              | Entradas en orden descendente con impacto, migración cuando proceda y vínculo al commit que modificó la versión.                                                                                                                                                                                                                                  |
| Guías existentes                                           | ¿Cómo trabajo con un componente concreto? | Mantener en cada guía los detalles del componente. Desde la raíz enlazar [Cuentas](../../apps/mfe-accounts/README.md), [Movimientos](../../apps/mfe-movements/README.md), [Shell](../../apps/shell/README.md), [Mock API](../../apps/mock-api/README.md) y [despliegue](../../deploy/README.md). Corregir únicamente inconsistencias comprobadas. |

### Decisiones técnicas aprobadas

| Propuesta                                                                                                   | Alternativa considerada                                 | Justificación                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Diagrama Mermaid dentro del README raíz y explicación textual breve                                         | Imagen exportada o sitio de documentación               | El diagrama se revisa en Git junto con el texto. La explicación conserva el recorrido si el visor no renderiza Mermaid.                                                        |
| Enlaces relativos entre documentos del repositorio y enlaces completos desde el paquete a ejemplos externos | Referencias relativas desde el paquete a `../../apps`   | El tarball se instala fuera del workspace. Para ejemplos históricos se fijará el SHA completo del código comprobado. El enlace al CHANGELOG incluido será relativo al paquete. |
| Extraer y ejecutar los ejemplos del README instalado                                                        | Copiar ejemplos en archivos de prueba independientes    | El contenido que lee el consumidor será el que se compile y ejecute en CI.                                                                                                     |
| GET y POST con la Mock API local, PUT y DELETE con Fetch inyectado                                          | Ampliar el servidor para documentar métodos adicionales | Se comprueban los cuatro métodos sin cambiar rutas ni efectos de negocio.                                                                                                      |
| Verificar enlaces internos y ejemplos en CI, revisar las demos públicas al cierre                           | Hacer depender cada PR de Vercel y de la base pública   | Las pruebas de la PR serán reproducibles sin credenciales ni escrituras externas. Una caída de la demo se registrará por separado.                                             |

### Arquitectura y ejecución de la plataforma

El diagrama distinguirá las importaciones en compilación de la carga de remotos en ejecución. Mostrará el Shell, los módulos React y Vue, el contrato de montaje v1, el uso de `@bank/http-client` en ambos consumidores y las peticiones a la API. La explicación seguirá una consulta y el refresco de saldo tras un registro. Indicará qué ocurre cuando falla la carga de un remoto y cómo se diferencia del rechazo de una consulta.

Comparar federación con composición local y cliente compartido con implementaciones por aplicación. Justificar Fetch inyectable, estado observable opcional y separación de reglas de dominio. Diferenciar la versión del contrato de montaje de la versión del paquete HTTP. Documentar el coste de coordinar remotos y los límites de cancelación, idempotencia y persistencia de datos.

La guía distinguirá tres recorridos locales desde la raíz tras `pnpm install --frozen-lockfile` con las versiones fijadas en el repositorio.

| Modo                 | Procesos en terminales separadas                                                                                                      | Comprobación                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| API local            | `pnpm --filter @bank/mock-api start`                                                                                                  | Consultar `http://127.0.0.1:3001/api/accounts`.                                                     |
| Consumidor autónomo  | API y `pnpm --filter @bank/mfe-accounts dev` o `pnpm --filter @bank/mfe-movements dev`                                                | Abrir `/cuentas` en 5174 o `/movimientos` en 5175 sin depender del Shell.                           |
| Plataforma integrada | Tras `pnpm build`, API y `preview` de Cuentas, Movimientos y Shell. Detener antes los servidores de desarrollo que usen esos puertos. | Abrir `http://127.0.0.1:5173/cuentas/acc-1`, registrar un movimiento ficticio y verificar el saldo. |

Para la demo pública se indicará que los datos son compartidos. Las comprobaciones públicas se limitarán a navegación y lecturas. La guía de operación conservará las instrucciones de despliegue. El README raíz explicará qué verifica una PR y cómo se seleccionan los proyectos afectados tras un push a main.

## Contrato y compatibilidad

La 008 conserva la entrada ESM, las declaraciones, los tipos y los efectos de la librería. No añade rutas, adaptadores ni dependencias de ejecución. En `packages/http-client/package.json` se incluirá explícitamente `CHANGELOG.md` junto a `dist` en `files`. Se comprobará la presencia de ambos documentos en el paquete instalado. Se conservarán las exclusiones de pruebas y herramientas de desarrollo.

La guía cubrirá `createHttpClient`, `HttpClient`, `ResourceHttpClient`, configuración, tipos de petición, cuerpos, respuestas, `isHttpClientError`, las siete categorías y `resource(fn)`. Explicará que el genérico no valida JSON, que un 204 o 205 devuelve `undefined` y que el consumidor valida los datos de negocio. Los ejemplos mostrarán cómo interpretar el error desde `unknown`, cancelar con una señal y distinguir la baja de una suscripción. Se utilizará `/accounts/acc-1` en el inicio rápido.

Los ejemplos de adopción enlazarán la [creación y limpieza en React](../../apps/mfe-accounts/src/index.ts), la [capa de datos en Vue](../../apps/mfe-movements/src/data.ts) y su [suscripción](../../apps/mfe-movements/src/Panel.vue). Una explicación ilustrativa de préstamos delimitará tipos, endpoints, contexto de sesión y ciclo de vida sin introducir otro consumidor.

### Historial y política de evolución

- Contrastar los commits `2821bb4`, `5446b1d` y `cf56ff8` y sus respectivos padres con el manifiesto. Reutilizar los enlaces permanentes de la especificación. Indicar la migración de errores nativos a `isHttpClientError` y cómo obtener `resource` por inferencia o con `ResourceHttpClient` sin alterar dobles de tipo `HttpClient`.
- En 0.x reservar los parches para correcciones compatibles y señalar en cada versión menor las ampliaciones y rupturas con su alternativa y migración. Antes de estabilizar, exigir contrato documentado, dos consumidores funcionales y comprobaciones de compatibilidad.
- Para una API estable, explicar PATCH, MINOR y MAJOR con ejemplos hipotéticos. Anunciar una retirada con una alternativa al menos una versión menor antes de eliminarla en una mayor. La guía distinguirá capacidades existentes, política futura y versiones efectivamente publicadas.
- La verificación del paquete leerá la versión del manifiesto para localizar el artefacto. La publicación 1.0.0, los tags, el registro y las credenciales quedan fuera de la 008. Si cambia la versión base antes de integrar esta PR, revisar los ejemplos y el historial sin sobrescribir cambios del otro trabajo.

## Verificación

### Ejemplos del paquete instalado

Extender [verify-package.sh](../../.github/verify-package.sh) conservando la instalación ESM temporal y los controles de tipos, dependencias y contenido existentes. Separar la extracción y las comprobaciones nuevas en auxiliares de verificación fuera del paquete. El verificador leerá el README de `node_modules/@bank/http-client` y reconocerá bloques TypeScript con marcadores únicos como el actual `<!-- example:movements -->`. Cada ejemplo obligatorio tendrá un nombre estable y un módulo aislado. Faltas, duplicados o bloques sin cerrar producirán un error con el identificador.

El verificador compilará los módulos con TypeScript estricto y resolución NodeNext. El proceso de pruebas iniciará `createMockServer()` en localhost y puerto libre. El consumidor recibirá únicamente la URL base y resolverá la librería desde el archivo instalado. No importará código interno del monorepo. Se cerrarán conexiones, servidor y suscripciones aun si falla una aserción. Los casos de cancelación y timeout usarán señales o transporte controlado para evitar depender de la velocidad de red.

| Criterios    | Comprobación y evidencia esperada                                                                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01, AC-02 | Seguir las instrucciones desde una copia limpia y probar tanto `workspace:*` como el archivo instalado fuera del repositorio. Comparar la cuenta de la lista con el detalle de `acc-1`.                                                                 |
| AC-03, AC-04 | Verificar GET, POST y el identificador devuelto. Inspeccionar método, cuerpo, ruta y encabezados en el transporte de prueba para PUT y DELETE. Comprobar 204, 404 con `ACCOUNT_NOT_FOUND`, `ABORT` y `TIMEOUT`.                                         |
| AC-05, AC-06 | Conservar el ensayo de Movimientos con tres GET y un POST, lista anterior visible, registro confirmado y ausencia de avisos tras la baja. Revisar el ejemplo ilustrativo de otro dominio contra la API exportada.                                       |
| AC-07, AC-08 | Comprobar enlaces de commits e historial instalado. Revisar las dos migraciones y aplicar la política a una corrección, una ampliación y una ruptura en ambas etapas.                                                                                   |
| AC-09        | En copias temporales quitar un marcador, introducir un argumento inválido y sustituir la ruta válida por `/accounts/1`. Exigir un diagnóstico de extracción, compilación o ejecución que identifique el ejemplo afectado.                               |
| AC-10, AC-11 | Revisar el diagrama renderizado frente al código. Repetir los tres recorridos locales y comprobar carga, error, listado, detalle, registro y refresco. Ejecutar Playwright sobre los remotos compilados siguiendo la guía del Shell.                    |
| AC-12, AC-13 | Verificar destinos y anclas locales y del paquete instalado. Abrir las tres interfaces públicas, confirmar contenido renderizado y validar el JSON de cuentas. Registrar fecha, URL y resultado. Revisar las referencias de integración en React y Vue. |
| AC-14        | Enlazar los cuatro entregables con el commit probado, las pruebas, la cobertura, la ejecución de **Verify monorepo**, el artefacto descargado e instalado y la última evidencia de despliegue. Indicar por separado todo lo pendiente.                  |

### Comprobaciones de cierre

Ejecutar desde la raíz con Node 22.23.1 y pnpm 11.9.0, tras liberar los puertos para Playwright.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm -r run test
pnpm --filter @bank/shell run test:e2e
RUNNER_TEMP="$(mktemp -d)" bash .github/verify-package.sh
```

Para E2E usar Chromium de Playwright o la opción de Chrome de la guía del Shell. Mantener la cobertura del cliente por encima o en el 95 % de líneas, ramas y funciones. La comprobación externa ampliada se ejecutará en el paso existente de [CI](../../.github/workflows/ci.yml). Incluir en la PR el enlace a la 008. El cierre distinguirá el resultado de la PR del despliegue anterior de main y evitará presentar una ejecución previa como evidencia de los cambios nuevos.
