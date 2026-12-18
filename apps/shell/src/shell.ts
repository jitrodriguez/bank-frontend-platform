import { destination, panelEntry } from './history';
import type { Cleanup, LoadRemote, Panel } from '@bank/shell-contract';
import { openPanel } from './panel';

const titles = { accounts: 'Cuentas', movements: 'Movimientos' };
interface Route {
  panels: Panel[];
  accountId?: string;
}

export function resolveRoute(path: string): Route {
  const parts = path.split('/');
  if (parts[0] !== '' || parts.length > 3) return { panels: [] };
  const [, section, segment] = parts;
  if (section === 'cuentas' && segment === undefined)
    return { panels: ['accounts'] };
  if (section === 'movimientos' && segment === undefined)
    return { panels: ['movements'] };
  if (!segment) return { panels: [] };
  let id: string;
  try {
    id = decodeURIComponent(segment);
  } catch {
    return { panels: [] };
  }
  if (!id.trim() || /[\\/]/.test(id)) return { panels: [] };
  if (section === 'cuentas')
    return { panels: ['accounts', 'movements'], accountId: id };
  // Vue distingue "nuevo" del identificador en su propia sección.
  if (section === 'movimientos') return { panels: ['movements'] };
  return { panels: [] };
}

export function startShell(
  menu: HTMLElement,
  main: HTMLElement,
  load: LoadRemote,
): Cleanup {
  const previousRestoration = history.scrollRestoration;
  history.scrollRestoration = 'manual';
  let panels: Cleanup[] = [];
  const links = menu.querySelectorAll('a');
  function clear() {
    for (const close of panels) close();
    panels = [];
    main.replaceChildren();
  }
  function render(confirmation = false) {
    clear();
    if (window.scrollY) window.scrollTo(0, 0);
    if (location.pathname === '/') history.replaceState(null, '', '/cuentas');
    const pathname = location.pathname;
    const route = resolveRoute(pathname);
    for (const link of links) {
      if (
        route.panels.length &&
        pathname.split('/')[1] === link.pathname.slice(1)
      )
        link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (!route.panels.length) {
      const title = document.createElement('h1');
      title.textContent = '404 · Página no encontrada';
      main.append(title);
      return;
    }
    if (confirmation) {
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      status.textContent = 'Movimiento registrado correctamente.';
      main.append(status);
    }
    const grid = document.createElement('div');
    grid.className = 'shell-panels';
    main.append(grid);
    for (const panel of route.panels) {
      const section = document.createElement('section');
      section.setAttribute('aria-label', titles[panel]);
      const title = document.createElement('h2');
      title.textContent = titles[panel];
      const host = document.createElement('div');
      if (panel === 'movements') section.append(title);
      section.append(host);
      grid.append(section);
      panels.push(
        openPanel(host, panel, load, {
          mode: 'integrated',
          pathname,
          navigate: (path, state) => navigate(path, panel, state),
          entry: panelEntry(panel, pathname, () => {
            history.replaceState(null, '', '/movimientos');
            render();
          }),
          ...(route.accountId ? { accountId: route.accountId } : {}),
          registered(id) {
            if (
              panel !== 'movements' ||
              pathname !== '/movimientos/nuevo' ||
              !id.trim() ||
              id === '.' ||
              id === '..' ||
              /[\\/]/.test(id)
            )
              return;
            history.replaceState(
              null,
              '',
              '/cuentas/' + encodeURIComponent(id),
            );
            render(true);
          },
        }),
      );
    }
  }
  function navigate(path: string, panel?: Panel, state?: unknown) {
    if (
      !path.startsWith('/') ||
      path.startsWith('//') ||
      /[\\?#\s]/.test(path) ||
      path === location.pathname
    )
      return;
    history.pushState(destination(path, panel, state), '', path);
    render();
  }
  function click(event: MouseEvent) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    const link =
      event.target instanceof Element ? event.target.closest('a') : null;
    if (
      !link ||
      link.origin !== location.origin ||
      link.target ||
      link.hasAttribute('download')
    )
      return;
    event.preventDefault();
    navigate(link.pathname);
  }
  const back = () => render();
  menu.addEventListener('click', click);
  window.addEventListener('popstate', back);
  render();
  return () => {
    menu.removeEventListener('click', click);
    window.removeEventListener('popstate', back);
    history.scrollRestoration = previousRestoration;
    clear();
  };
}
