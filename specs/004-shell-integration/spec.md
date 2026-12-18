# 004 · Shell Integration

Especificación aprobada. Los diagramas y criterios describen el comportamiento esperado.

## Objetivo y alcance

Una persona con sesión asumida puede consultar sus cuentas, revisar los movimientos de una cuenta y registrar un movimiento simulado. El Shell integra Cuentas (React) y Movimientos (Vue) sin impedir que cada equipo ejecute su aplicación por separado.

La integración amplía la prueba técnica. Ambos consumidores utilizan directamente la dependencia pública `@bank/http-client` para comunicarse con la [API simulada](../../apps/mock-api/README.md). Cada consumidor presenta sus estados de carga y error. Esta especificación conserva los contratos de [HTTP Client](../001-http-client/spec.md) y [Error Handling](../002-error-handling/spec.md) y deja abierta la evolución de Resource State (003).

Quedan fuera la autenticación real o simulada, los datos reales, la migración a Astro, el sistema de diseño, el detalle desplegable y el despliegue de la demo.

## Diagramas de referencia

### Arquitectura y autonomía (FR-01, FR-02)

```mermaid
flowchart TD
    S["Shell · TypeScript nativo"] --> F["Module Federation · Carga por ruta"]
    F --> R["Cuentas · React"]
    F --> V["Movimientos · Vue"]
    A["Entrada autónoma de Cuentas"] --> R
    B["Entrada autónoma de Movimientos"] --> V
    R --> H["@bank/http-client · Dependencia de cada app"]
    V --> H
    H --> API["API simulada"]
```

### Rutas y composición (FR-03 a FR-06, FR-08)

```mermaid
flowchart TD
    S["Menú del Shell"] --> C["/cuentas · React"]
    I["/"] -->|Redirección| C
    S --> M["/movimientos · Vue"]
    C --> D["/cuentas/:accountId"]
    D --> R["React · Detalle y saldo"]
    D --> V["Vue · Movimientos de esa cuenta"]
    V --> T["/movimientos/:movementId · Vue"]
    M --> T
    M --> N["/movimientos/nuevo · Vue"]
    N -->|Alta integrada confirmada| D
    N -->|Alta autónoma confirmada| M
    X["Ruta desconocida"] --> Y["Shell · Página 404"]
    T -->|Recurso inexistente| Z["Vue · Movimiento no encontrado"]
```

### Registro integrado y actualización del saldo (FR-06, FR-07)

```mermaid
sequenceDiagram
    actor U as Usuario
    participant V as Movimientos
    participant A as API simulada
    participant S as Shell
    participant R as Cuentas
    U->>V: Confirmar registro
    V->>A: POST /api/movements
    alt Registro confirmado
        A-->>V: 201 con movimiento y accountId
        V->>S: Volver al detalle de la cuenta afectada
        par Actualizar saldo
            S->>R: Mostrar cuenta
            R->>A: GET /api/accounts/:id
            A-->>R: Saldo actualizado
        and Actualizar movimientos
            S->>V: Mostrar movimientos de esa cuenta
            V->>A: GET /api/movements
            A-->>V: Lista para filtrar por accountId
        end
    else Registro sin confirmar
        V-->>U: Informar del problema sin repetir el envío
    end
```

## Requisitos funcionales

- **FR-01** — El Shell en TypeScript nativo debe arrancar sin remotos disponibles y cargar por ruta los módulos compatibles mediante Module Federation. Cada consumidor debe funcionar por separado con la API y admitir versiones compatibles sin recompilar el Shell.
- **FR-02** — El Shell debe proporcionar un contenedor por montaje. Cada módulo debe exponer `mount` y devolver una función de limpieza propia. Al abandonar una vista, el Shell debe invocarla una vez por montaje retirado. Cada consumidor libera su interfaz, escuchas y suscripciones. El Shell debe descartar cargas tardías de rutas abandonadas.
- **FR-03** — El Shell debe dirigir `/` a `/cuentas`, ofrecer ambas secciones en el menú y coordinar URL, acceso directo, recarga, Atrás y Adelante. Cada consumidor resuelve sus vistas dentro de su sección. El Shell reconoce además la ruta compuesta de cuenta y muestra una página 404 con el menú disponible cuando la ruta es desconocida.
- **FR-04** — En `/cuentas/:accountId` se deben mostrar simultáneamente el detalle de React y los movimientos de Vue correspondientes a la misma referencia técnica. La URL solo usa identificadores ficticios para seleccionar recursos. Se excluyen números bancarios, CCI, saldos y credenciales. En producción el servidor tendría que autorizar el acceso a cada recurso.
- **FR-05** — Movimientos debe ofrecer el listado general en `/movimientos`, una página propia en `/movimientos/:movementId` desde cualquiera de los dos listados y el formulario en `/movimientos/nuevo`. La ruta de registro tiene prioridad sobre el identificador dinámico.
- **FR-06** — Cuando la API confirma un registro, Movimientos debe mostrar la confirmación. En el Shell se regresa al detalle de la cuenta afectada. En ejecución autónoma se vuelve al listado de Movimientos. La carga inicial de la pantalla de destino debe reflejar el registro confirmado sin una segunda ronda de consultas. Un fallo posterior de lectura debe permitir reintentar la consulta sin reenviar el registro.
- **FR-07** — Un fallo de carga o montaje debe quedar localizado en su panel con la acción «Reintentar». Cada consumidor gestiona sus fallos internos y HTTP. El menú y los demás paneles disponibles deben seguir operativos incluso si falla una limpieza. El aislamiento cubre estos fallos controlables dentro de la misma página.
- **FR-08** — Una cuenta inexistente debe producir un aviso en Cuentas y evitar mostrar movimientos ajenos o el listado general como sustituto. Ante un movimiento inexistente, Movimientos debe informar del error dentro de su página de detalle. Una lista válida sin resultados debe distinguirse de un error.
- **FR-09** — Debe poder comprobarse el Shell sin consumidores reales mediante módulos simulados exclusivos de las pruebas automatizadas. La integración final requiere verificar también las dos aplicaciones reales.
- **FR-10** — Cada vista carga los datos que necesita al abrirse. Una vista ya cargada conserva los resultados hasta que el usuario recargue la página o vuelva a abrirla. El paso del tiempo, recuperar el foco o volver a mostrar la pestaña no deben generar consultas. Se mantiene el reintento manual ante un fallo.
- **FR-11** — En modo integrado el Shell posee el historial y vincula el origen de un detalle a la entrada que lo abrió. Cada panel puede leer y sustituir únicamente su estado de presentación por entrada. Se admiten rutas internas de listado general o cuenta concreta. Excluir credenciales, saldos, números bancarios, entidades de negocio y búsquedas sensibles. El panel valida sus datos y restaura la posición después del renderizado.

## Criterios de aceptación

### AC-01 · Arranque sin remotos (FR-01, FR-03, FR-07)

- **Given** — Ambos remotos están indisponibles.
- **When** — Se abre `/` y después se elige Movimientos.
- **Then** — Primero aparece `/cuentas` y después `/movimientos`. En ambas rutas funcionan el menú y el reintento del módulo solicitado.

### AC-02 · Ejecución autónoma (FR-01, FR-05)

- **Given** — La API está disponible y el Shell está apagado.
- **When** — Se inicia cada consumidor por separado con el otro apagado.
- **Then** — React permite listar y consultar cuentas con estados de carga y error. Vue permite listar, abrir un detalle y registrar un movimiento sin depender de React.

### AC-03 · Actualización independiente (FR-01)

- **Given** — El Shell carga una versión compatible de Movimientos.
- **When** — Se sustituye el remoto por otra versión compatible en la misma dirección y se abre una sesión nueva.
- **Then** — Se observa la nueva versión sin recompilar el Shell ni Cuentas.

### AC-04 · Selección y recarga (FR-03, FR-04)

- **Given** — La API inicial contiene movimientos de `acc-1` y `acc-2`.
- **When** — Se elige `acc-1`, se recarga y se abre directamente `/cuentas/acc-1` en otra pestaña.
- **Then** — En cada caso React muestra el saldo de `acc-1` y Vue solo sus movimientos. La referencia técnica basta para recuperar la selección.

### AC-05 · Regreso contextual desde un movimiento (FR-03, FR-05, FR-11)

- **Given** — En `/cuentas/acc-1`, `/cuentas/acc-2` o `/movimientos` hay una búsqueda y una posición distintas por entrada. Cada lista contiene una fila seleccionable.
- **When** — Se abre esa fila, se recarga el detalle y se vuelve con el enlace de la interfaz o Atrás. Se usa Adelante y se vuelve otra vez.
- **Then** — Cada regreso recupera la entrada exacta, su referencia, filtro y desplazamiento disponible una vez renderizados los resultados. Adelante recupera el detalle. No hay entradas duplicadas, mezcla de paneles ni lecturas adicionales por restaurar. Una vista retirada no desplaza la siguiente.
- **Límite** — Al entrar directamente, incluso tras recargar, o con origen inválido, el enlace vuelve a `/movimientos` sin filtros. No retrocede a una página ajena.

### AC-06 · Registro y saldo (FR-04, FR-05, FR-06)

- **Given** — `acc-1` tiene 125000 centavos y se abre `/movimientos/nuevo`.
- **When** — Se registra un débito de 550 centavos y la API confirma el alta.
- **Then** — Se muestra la confirmación y se abre `/cuentas/acc-1`. Las nuevas consultas muestran 124450 centavos y el movimiento una sola vez. Recargar conserva los datos sin otro POST.

### AC-07 · Fallos antes y después de confirmar (FR-06, FR-07)

- **Given** — Se envía un registro y se simula por separado un error del POST o un error de lectura del saldo tras el alta confirmada.
- **When** — Se observa el resultado y, en el segundo caso, se reintenta la lectura.
- **Then** — El primer caso no anuncia éxito. El segundo conserva la confirmación y recupera el saldo cuando la API responde. En cada caso se emitió un solo POST.

### AC-08 · Fallo parcial y recuperación (FR-07, FR-09)

- **Given** — En el detalle de cuenta, React funciona y el remoto de Vue falla al cargar o montar.
- **When** — Se restablece el remoto y se pulsa «Reintentar».
- **Then** — El saldo y el menú permanecen disponibles. Solo se recupera el panel de Vue. El montaje de React sigue siendo el original.

### AC-09 · Consulta lenta, vacía o fallida (FR-07, FR-08)

- **Given** — Ambos módulos están montados para una cuenta válida.
- **When** — La consulta de movimientos se demora y termina con una lista vacía o con un error.
- **Then** — Vue indica carga y después distingue la ausencia de movimientos del fallo de consulta. Cuentas sigue disponible. Reintentar la consulta fallida no recarga el remoto.

### AC-10 · Cuenta inexistente (FR-04, FR-08)

- **Given** — Se acaba de consultar una cuenta con movimientos.
- **When** — Se abre `/cuentas/no-existe` y la API devuelve 404.
- **Then** — Cuentas informa de que la cuenta no existe. No se ven el saldo anterior, movimientos de otras cuentas ni el listado general.

### AC-11 · Navegación durante una carga (FR-02, FR-04, FR-09)

- **Given** — Un módulo o una respuesta para `acc-1` sigue pendiente.
- **When** — Se navega a `acc-2` y después termina la carga anterior.
- **Then** — La URL y ambos paneles siguen en `acc-2`. La carga tardía no añade otra vista ni reemplaza sus datos.

### AC-12 · Limpieza y fallo al salir (FR-02, FR-07, FR-09)

- **Given** — Dos módulos simulados registran los montajes, las limpiezas y las suscripciones activas.
- **When** — Se abandona el detalle y se vuelve a entrar. Se repite el caso con una limpieza que lanza un error.
- **Then** — En la salida normal cada montaje retirado recibe una sola limpieza y no acumula suscripciones. Si una limpieza falla, se intenta la otra y la navegación permanece operativa.

### AC-13 · Movimiento externo y recarga manual (FR-10)

- **Given** — El detalle de `acc-1` terminó de cargar. Desde otra sesión de la misma API simulada se registra un movimiento en esa cuenta.
- **When** — En la primera pestaña se deja pasar un minuto, se cambia de pestaña y se regresa. Después se recarga la página manualmente.
- **Then** — Antes de la recarga se mantienen el saldo y la lista originales sin nuevas peticiones de esa vista. Al recargar se conserva la cuenta seleccionada y se muestran el saldo actualizado y el nuevo movimiento una sola vez, sin emitir un POST desde esa pestaña.

### AC-14 · Ruta desconocida (FR-03)

- **Given** — El Shell está disponible.
- **When** — Se abre `/ruta-inexistente`.
- **Then** — El Shell muestra su página 404 y el menú permite abrir Cuentas y Movimientos.

### AC-15 · Movimiento inexistente (FR-05, FR-08)

- **Given** — Se acaba de consultar un movimiento válido.
- **When** — Se abre `/movimientos/no-existe` y la API devuelve 404.
- **Then** — Vue informa de que el movimiento no existe en la vista de detalle. Desaparecen los datos anteriores y se conserva el menú sin mostrar la página 404 del Shell.

### AC-16 · Registro autónomo (FR-01, FR-05, FR-06)

- **Given** — Movimientos se ejecuta con la API simulada y sin el Shell ni Cuentas.
- **When** — La API confirma el registro de un movimiento para `acc-1`.
- **Then** — Vue muestra la confirmación y vuelve a su listado, donde aparece el nuevo movimiento una sola vez. No intenta abrir Cuentas ni repetir el POST.
