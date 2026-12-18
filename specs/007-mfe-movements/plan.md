# Plan · Movimientos en Vue

[Especificación](spec.md) · [Tareas](tasks.md)

## Diseño

En apps/mfe-movements, Vue 3 y Vite sirven la misma interfaz en la aplicación autónoma y el remoto. History API basta para las tres rutas autónomas. Un router adicional complicaría la coordinación con el historial del Shell. En modo integrado se delegan los cambios de ruta al anfitrión. El listado permite buscar por concepto localmente. Se reutiliza la identidad visual de Cuentas con estilos limitados al panel, sin cargar React.

El cliente público @bank/http-client gestiona recursos y errores. Cada montaje tiene una lectura cancelable. La referencia de cuenta restringe el listado antes de renderizarlo. El formulario valida centavos como dígitos y bloquea el envío de forma síncrona antes del POST. Una respuesta incierta permite revisar el listado. Un bloqueo local cubre un formulario activo, mientras que la idempotencia entre sesiones requeriría cambios en la API.

## Contrato y compatibilidad

Vite expone movements/mount en el puerto 5175. contractVersion 1 y mount(container, context) con limpieza síncrona reproducen la interfaz de la 004 mediante tipos estructurales mientras el paquete privado del Shell no esté en main. El contexto contiene mode, pathname, accountId opcional, signal, navigate y registered. Al confirmar, el propietario del historial reemplaza el formulario y conserva el aviso fuera del resultado de la lectura. Sin cambios de versión o API de la librería compartida.

## Verificación

Vitest y DOM simulado para errores y concurrencia. Chromium con API ficticia para comprobar navegación, registro, adaptación móvil y montaje federado. Desde raíz ejecutar pnpm check, pnpm build y pnpm -r run test.
