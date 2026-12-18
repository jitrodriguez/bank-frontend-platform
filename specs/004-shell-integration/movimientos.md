# 004 → 007 · Navegación contextual

Contrato de integración v1 para Movimientos. [Tipos del Shell](../../packages/shell-contract/src/index.ts) · [AC-05](spec.md) · [Pruebas de navegación](../../apps/shell/e2e/navigation.spec.ts)

## Extensión opcional de MountContext

```ts
interface NavigationContext {
  readonly navigate: (path: string, state?: unknown) => void;
  readonly entry?: {
    readonly state: unknown;
    readonly replace: (state: unknown) => void;
    readonly back: () => void;
  };
}
```

Los demás campos permanecen iguales. En modo integrado solo el Shell escribe el historial. Vue autónomo provee su propio adaptador. Los consumidores anteriores pueden seguir usando `navigate(path)`.

## Desde la lista

En una activación normal de la fila, conservar el estado antes de navegar. Mantener un enlace real para abrir en otra pestaña. Usar la ruta de detalle con el ID técnico codificado como segmento.

```ts
const path = context.pathname;
context.entry?.replace({ path, search, scrollY: window.scrollY });
context.navigate(detailPath, { path: detailPath, origin: path });
```

`search` representa únicamente el filtro de presentación apto para persistir. Vue debe excluir consultas sensibles. No guardar resultados, saldos, números bancarios ni credenciales. Los datos de cada panel son registros planos de hasta 16 propiedades escalares, con textos de hasta 1024 caracteres. El Shell descarta registros inválidos, campos financieros evidentes y secuencias largas de dígitos. Estas comprobaciones no detectan toda la información sensible.

## Desde el detalle

El Shell deriva el origen de la ruta efectiva y expone `{ path, origin }` o `undefined` en `entry.state`. Validar el tipo, la coincidencia de `path` y el origen antes de usarlo en el enlace. Solo se admiten `/movimientos` y `/cuentas/:accountId` con identificador técnico alfanumérico, guiones o guiones bajos. Mostrar «Volver a mi cuenta» o «Volver a movimientos». Si falta contexto válido, usar `href="/movimientos"`.

Para un clic sin modificadores, prevenir la navegación nativa y ejecutar una sola acción.

```ts
if (context.entry) context.entry.back();
else context.navigate('/movimientos');
```

El Shell usa Atrás para conservar Adelante. Sin origen válido sustituye el detalle por el listado general. Cuando existe Navigation API también contrasta la URL anterior. Con History API clásica depende de los metadatos de la entrada creada por el Shell.

## Al volver

Validar `entry.state` como `{ path, search, scrollY }` de la ruta actual. Restaurar el filtro antes de presentar los resultados. Tras el GET habitual, esperar al render de las filas con `nextTick` y un cuadro de animación. Comprobar `signal.aborted` antes de desplazar y cancelar el trabajo pendiente al desmontar. Acotar el desplazamiento al espacio visible disponible. En modo integrado el Shell controla `history.scrollRestoration`.

Verificar recarga del detalle, clic de regreso, Atrás, Adelante, dos cuentas, dos visitas a la misma cuenta, listado general, origen inválido y lista demorada. Repetir con Vue real antes de validar la demo en Vercel.
