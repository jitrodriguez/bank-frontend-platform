# Plan · Shell Integration

[Especificación 004 aprobada](spec.md) · Propuesta técnica para revisión

## Diseño

En la base `90264f5` las tres entradas de interfaz están vacías. El Shell podrá probarse con módulos simulados mientras se desarrollan los consumidores. La aceptación final requiere las aplicaciones reales. Se mantiene la sesión asumida.

### Alternativas y elección propuesta

- **Federación.** Vite para las tres apps, [@module-federation/vite](https://module-federation.io/integrations/build-tool/vite) para exponer remotos ESM y el [runtime de Module Federation](https://module-federation.io/guide/runtime/runtime-api) para cargarlos en el Shell. Rsbuild con Rspack ofrece una alternativa integrada. Preferimos Vite por el uso de la misma herramienta en los dos modos de cada consumidor y el runtime explícito para poder sustituir el cargador en pruebas. El coste es verificar la resolución de recursos y reintentos en builds reales.
- **Tipos.** Un paquete privado permite comprobar los tres proyectos con los remotos apagados. Descargar tipos federados exige artefactos disponibles y mantener copias locales independientes permite que diverjan las firmas. El paquete añade una dependencia de desarrollo que debe evolucionar de forma compatible.
- **Navegación.** History API con un único propietario por página evita coordinar dos routers que escriban en el historial. A cambio hay que cubrir enlaces, recargas y navegación del navegador explícitamente.
- **Estilos.** CSS Modules por panel y reglas del Shell limitadas a su estructura. Shadow DOM refuerza el aislamiento, pero complica la inserción de estilos y los elementos flotantes. Evitar selectores globales de los remotos y comprobar ambos órdenes de montaje.
- **Pruebas.** Vitest para lógica y simulaciones, Playwright con Chromium para federación real. El ejecutor de Node existente sigue siendo suficiente en la API y el cliente. La comprobación de recursos remotos e historial requiere un navegador.

### Responsabilidades

- `apps/shell` — TypeScript nativo, menú, historial integrado, composición por ruta, contenedores y recuperación por panel. Sin consultas de dominio.
- `apps/mfe-accounts` y `apps/mfe-movements` — Entrada autónoma y entrada federada sin arranque automático, ambas sobre el mismo montaje. React y Vue quedan en sus consumidores. Cada uno declara `@bank/http-client` mediante `workspace:*` y usa sus exportaciones públicas. Sin dependencias singleton obligatorias en federación, a costa de incluir el cliente en cada build.
- `packages/shell-contract` — Nuevo paquete privado `@bank/shell-contract` de solo tipos, exportado desde fuente TypeScript y consumido con `import type` como dependencia de desarrollo. Los patrones actuales del workspace ya lo admiten.
- Raíz y CI — Scripts, dependencias, lockfile y comprobaciones de TSX y Vue con TypeScript estricto y `vue-tsc`. Se conserva el contrato de la [API simulada](../../apps/mock-api/README.md) y de la librería HTTP. Sin dependencia de decisiones pendientes de la 003.

### Arranque y carga independiente

Puertos locales propuestos en `127.0.0.1` con fallo explícito si están ocupados. Shell 5173, Cuentas 5174, Movimientos 5175 y API 3001. Cada remoto sirve su HTML y expone `./mount` mediante `remoteEntry.js` de tipo `module`. Los nombres de carga son `accounts/mount` y `movements/mount`.

El Shell muestra el menú antes de conectar con los remotos. Lee direcciones de confianza de un archivo de configuración de su origen, nunca de parámetros de navegación. Valida cada entrada por separado, usa `createInstance` y solicita `loadRemote` solo para paneles activos. Si falla la configuración, mantiene la navegación y permite reintentar su lectura. El cargador simulado solo se inyecta en pruebas.

Resolver las rutas de interfaz al HTML correspondiente, conservar el 404 de recursos ausentes y servir fragmentos y estilos desde el origen del remoto con CORS para el Shell. Revalidar configuración y entrada en sesiones nuevas. Publicar primero fragmentos con hash y luego la entrada, conservando recursos anteriores para sesiones activas y reversión. El despliegue público queda fuera.

## Contrato y compatibilidad

### Frontera propuesta

Cada remoto exporta los valores nombrados `contractVersion` y `mount`. El paquete privado describe sus firmas.

```ts
export type Panel = 'accounts' | 'movements';
export type Cleanup = () => void;

export interface MountContext {
  readonly mode: 'integrated' | 'standalone';
  readonly pathname: string;
  readonly accountId?: string;
  readonly signal: AbortSignal;
  readonly navigate: (path: string, state?: unknown) => void;
  readonly entry?: {
    readonly state: unknown;
    readonly replace: (state: unknown) => void;
    readonly back: () => void;
  };
  readonly registered: (accountId: string) => void;
}

export interface RemoteModule {
  readonly contractVersion: 1;
  readonly mount: (container: HTMLElement, context: MountContext) => Cleanup;
}

export type LoadRemote = (panel: Panel) => Promise<RemoteModule>;
```

La carga es asíncrona. El montaje es síncrono y entrega una limpieza por instancia antes de finalizar las consultas. Validar en ejecución la versión, la función de montaje y la limpieza devuelta. Si el montaje lanza un error, el propio adaptador revierte efectos parciales. Estas comprobaciones detectan incompatibilidades de forma. Los remotos comparten el entorno JavaScript y deben ser de confianza.

El contexto pertenece a una activación. Incluye una ruta interna y, solo en el detalle compuesto, la referencia técnica de cuenta. Excluye saldos, credenciales y objetos de frameworks. El adaptador autónomo proporciona sus propias funciones de navegación y confirmación. Las ampliaciones opcionales compatibles conservan v1. Ante una ruptura, mantener v1 y una nueva exposición en paralelo hasta migrar a todos los consumidores. Una versión incompatible falla solo en su panel. El paquete HTTP conserva su versión y sus exportaciones.

### Rutas y ciclo de vida

- El Shell reemplaza `/` por `/cuentas`. Resuelve por segmentos completos, monta React en la lista y ambos módulos en paralelo en `/cuentas/:accountId`. Vue resuelve listado, registro y detalle bajo `/movimientos`, priorizando `nuevo` sobre el ID dinámico. El Shell muestra 404 para rutas desconocidas y el consumidor gestiona recursos inexistentes.
- `navigate` acepta rutas internas y rechaza direcciones externas. Mantener enlaces reales, codificar cada identificador como segmento, añadir una entrada por navegación y restaurar con `popstate` sin escribir otra. El modo autónomo conserva su propio historial.
- Cada panel tiene un contenedor y una generación de carga. Al cambiar de vista o cuenta, invalidar la generación, abortar las lecturas propias con `signal`, invocar una vez la limpieza y retirar el contenedor aunque esta falle. React libera su raíz y Vue desmonta su instancia. Ambos retiran escuchas y suscripciones. Ignorar respuestas, cargas y callbacks tardíos. Un fallo de limpieza no bloquea la salida de los demás paneles.
- Mostrar carga por panel. Ante un fallo de descarga, contrato o montaje, ofrecer «Reintentar» allí. Descartar promesas rechazadas y volver a resolver la entrada afectada. Verificar con el runtime real que una carga fallida no queda almacenada. Si se conserva el fallo, renovar el registro del remoto con una URL versionada y verificar también la recuperación de fragmentos. Evitar recargar la página o remontar el panel sano.
- Los límites de error de React y el manejo de errores de Vue cubren fallos internos. El consumidor distingue errores HTTP mediante `isHttpClientError`, carga, vacío y cancelación. Reintentar una lectura solo repite el GET fallido.

### Regreso contextual con la 007 (AC-05)

[Contrato y ejemplos de integración para Movimientos](movimientos.md)

Conservar v1 mediante capacidades opcionales. Usar la entrada del navegador evita una pila global que confunda visitas a la misma cuenta. Los parámetros de URL expondrían el filtro. Una copia independiente de la presentación de cada panel vive en su propia clave de `history.state`. El Shell guarda aparte ruta y origen comprobado. Nunca interpreta el texto de búsqueda.

Antes de navegar, el panel guarda su presentación mediante `entry.replace`. El segundo argumento de `navigate` inicializa solo la entrada de destino del emisor. El Shell deriva el origen de la ruta activa, admite únicamente la lista general y el detalle de cuenta, y verifica la correspondencia con el detalle actual. Un regreso válido usa `history.back()` una sola vez. Sin procedencia válida se sustituye el detalle por la lista general. Atrás y Adelante reconstruyen desde la entrada activa sin insertar otra.

El Shell pone la restauración automática en modo manual mientras está montado. Vue espera al GET habitual y al render filtrado antes de desplazar, acota la posición disponible y respeta la señal de cancelación. Los callbacks obsoletos se ignoran. El estado se limita a presentación pequeña, serializable y sin datos bancarios. React y remotos v1 anteriores pueden omitir la extensión.

### Datos y registro

React consulta `GET /api/accounts/:id`. La API simulada entrega la lista completa en `GET /api/movements`. Vue filtra por igualdad exacta de `accountId` antes de renderizar, incluso cuando React sigue cargando. La API ficticia solo admite movimientos de cuentas existentes. Nunca sustituir un resultado vacío por el listado general ni conservar datos anteriores. Una API real debe autorizar y acotar cada lectura. Vue consulta `GET /api/movements/:id` para el detalle individual.

Vue bloquea envíos duplicados mientras espera `POST /api/movements`. Solo tras el 201 comunica el identificador devuelto mediante `registered`. El propietario de la navegación mantiene la confirmación fuera del formulario y reemplaza su entrada por el detalle de cuenta integrado o el listado autónomo. El aviso sobrevive a un error de lectura en destino. Cargar una sola vez cada recurso de destino. Sin reenvío automático, segunda ronda de lecturas, temporizadores ni consultas al recuperar el foco. Abandonar la vista no revierte una escritura recibida por la API.

## Verificación

Estrategia para la implementación. Las pruebas siguientes están pendientes.

- **Unidad y contrato** — Comprobar tipos de cada entrada contra `RemoteModule`, versiones y formas incompatibles, prioridad de rutas, historial, cancelación y callbacks tardíos.
- **Integración simulada** — Vitest con promesas controladas y contadores de montajes, limpiezas y suscripciones. Reproducir indisponibilidad total, error parcial, recuperación localizada, cambios rápidos de cuenta y fallos de limpieza (AC-01, AC-08, AC-11, AC-12).
- **Navegador real** — Servir builds en tres orígenes con la API reiniciada por escenario. Ejecutar también cada consumidor aislado (AC-02, AC-16). Probar acceso directo, recarga, historial, detalles, latencia, vacío, errores y rutas desconocidas (AC-04, AC-05, AC-09, AC-10, AC-14, AC-15). Bloquear y restaurar la entrada y un fragmento para repetir AC-08. Para AC-03 sustituir solo un remoto en la misma dirección y observar la nueva versión en un contexto nuevo con el mismo hash del Shell.
- **Escritura y consumo** — En AC-06 y AC-07 contar POST y GET, verificar que 125000 menos 550 da 124450 centavos y que el reintento de lectura conserva la confirmación. En AC-13 registrar desde otra sesión, avanzar un minuto con reloj controlado, cambiar de pestaña y comprobar cero consultas adicionales hasta la recarga y ningún POST desde la primera pestaña.
- **Clon limpio y CI** — Node 22.23.1 y pnpm 11.9.0. Tras `pnpm install --frozen-lockfile`, el cliente exporta tipos desde `dist` y CI comprueba tipos antes de compilar. Proponemos preparar `pnpm --filter @bank/http-client run build` al inicio de los scripts raíz de comprobación y desarrollo. Mantener `pnpm check`, `pnpm build`, `pnpm -r run test` y la verificación externa del paquete en **Verify monorepo**. Añadir un script de integración del Shell tras compilar e instalar Chromium en CI. Validar versiones compatibles con Node y pnpm, tiempo del flujo y arranque desde cero antes de aceptar la integración.

La revisión del plan debe confirmar herramientas, paquete privado, contrato y pruebas. El desglose por tareas queda pendiente de aprobación.
