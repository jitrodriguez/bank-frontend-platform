import type {
  Cleanup,
  LoadRemote,
  MountContext,
  Panel,
} from '@bank/shell-contract';

export function openPanel(
  host: HTMLElement,
  panel: Panel,
  load: LoadRemote,
  context: Omit<MountContext, 'signal'>,
): Cleanup {
  let active = true;
  let controller: AbortController;
  let cleanup: Cleanup | undefined;

  function release(dispose: Cleanup) {
    try {
      dispose();
    } catch (error) {
      console.error('Error al desmontar', panel, error);
    }
  }

  async function attempt() {
    if (!active) return;
    controller = new AbortController();
    const { signal } = controller;
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.className = 'shell-loading';
    const symbol = document.createElement('span');
    symbol.setAttribute('aria-hidden', 'true');
    const label =
      panel === 'accounts'
        ? context.accountId
          ? 'cuenta'
          : 'cuentas'
        : 'movimientos';
    status.append(symbol, `Cargando ${label}…`);
    host.replaceChildren(status);
    host.setAttribute('aria-busy', 'true');
    try {
      const remote = await load(panel);
      if (signal.aborted) return;
      if (remote.contractVersion !== 1 || typeof remote.mount !== 'function')
        throw new Error('Contrato incompatible');

      // Cada intento tiene su propio nodo, incluso si un montaje anterior falló.
      const container = document.createElement('div');
      host.replaceChildren(container);
      const { entry } = context;
      const dispose = remote.mount(container, {
        ...context,
        signal,
        ...(entry && {
          entry: {
            get state() {
              return signal.aborted ? undefined : entry.state;
            },
            replace(value: unknown) {
              if (!signal.aborted) entry.replace(value);
            },
            back() {
              if (!signal.aborted) entry.back();
            },
          },
        }),
        navigate: (path, state) => {
          if (!signal.aborted) context.navigate(path, state);
        },
        registered: (id) => {
          if (!signal.aborted) context.registered(id);
        },
      });
      if (typeof dispose !== 'function') throw new Error('Falta la limpieza');
      if (signal.aborted) release(dispose);
      else cleanup = dispose;
    } catch {
      if (signal.aborted) return;
      controller.abort();
      const message = document.createElement('p');
      message.setAttribute('role', 'alert');
      message.textContent =
        panel === 'accounts'
          ? 'No pudimos cargar Cuentas.'
          : 'No pudimos cargar Movimientos.';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Reintentar';
      retry.addEventListener('click', attempt, { once: true });
      host.replaceChildren(message, retry);
    } finally {
      host.removeAttribute('aria-busy');
    }
  }

  void attempt();
  return () => {
    if (!active) return;
    active = false;
    controller.abort();
    if (cleanup) release(cleanup);
    host.replaceChildren();
  };
}
