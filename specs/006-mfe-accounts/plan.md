# Plan · Cuentas en React

[Especificación](spec.md) · [Tareas](tasks.md)

## Diseño

Vite sirve la entrada autónoma de apps/mfe-accounts en 5174 y expone accounts/mount mediante Module Federation. Ambas entradas usan el mismo panel React. Para dos rutas basta History API en la entrada autónoma. Un router adicional duplicaría la navegación que controla el Shell en modo integrado. Los estilos locales y variables de color se limitan al panel. Solo la aplicación autónoma dibuja su cabecera.

## Contrato y compatibilidad

El módulo privado exporta contractVersion 1 y mount(container, context) que devuelve una función de limpieza. Consumimos el subconjunto estructural de la propuesta 004 (mode, pathname, accountId opcional, signal y navigate) hasta disponer del paquete de tipos. El anfitrión elige la ruta y cambia de montaje. La limpieza cancela la lectura y libera la raíz y suscripción.

Cada montaje crea un recurso de @bank/http-client para la lista o detalle. Validar id, nombre, moneda PEN o USD y saldo entero en centavos. Traducir el 404 de detalle, separar vacío de error y reintentar solo por acción explícita. Sin cambios de API ni versión en la librería. Preparar dist del cliente antes del chequeo de tipos y desarrollo autónomo.

## Verificación

Vitest con DOM simulado y transporte controlado para errores, concurrencia y limpieza. Verificar con navegador y API ficticia los recorridos de escritorio, móvil y teclado. Ejecutar pnpm check, pnpm build y pnpm -r run test.
