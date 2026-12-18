import type { Panel, MountContext } from '@bank/shell-contract';

const list = '/movimientos';
const isOrigin = (path: unknown): path is string =>
  typeof path === 'string' &&
  (path === list || /^\/cuentas\/[a-zA-Z0-9_-]+$/.test(path));
const isDetail = (path: string) =>
  path !== '/movimientos/nuevo' && /^\/movimientos\/[a-zA-Z0-9_-]+$/.test(path);

type Presentation = Record<string, string | number | boolean | null>;
interface Entry {
  shell: { path: string; origin?: string };
  accounts?: Presentation;
  movements?: Presentation;
}

// Solo registros planos de presentación. El emisor debe excluir texto sensible.
function presentation(value: unknown): Presentation | undefined {
  if (
    !value ||
    typeof value !== 'object' ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    return;
  const entries = Object.entries(value);
  if (entries.length > 16) return;
  for (const [key, item] of entries) {
    if (
      !/^[a-z][a-z0-9_]{0,39}$/i.test(key) ||
      /password|token|secret|credential|balance|saldo|account|cuenta|cci|amount|importe|card|tarjeta/i.test(
        key,
      )
    )
      return;
    if (typeof item === 'string' && /(?:\d[ -]?){12,}/.test(item)) return;
    if (
      item !== null &&
      typeof item !== 'boolean' &&
      !Number.isFinite(item) &&
      !(typeof item === 'string' && item.length <= 1024)
    )
      return;
  }
  return Object.fromEntries(entries);
}

function current(path: string): Entry {
  const state = history.state;
  if (state?.shell?.path !== path) return { shell: { path } };
  const result: Entry = { shell: { path } };
  if (isDetail(path)) {
    // El Shell genera las rutas. Un UUID puede contener doce cifras seguidas.
    const { origin } = state.shell;
    if (
      isOrigin(origin) &&
      state.movements?.path === path &&
      state.movements.origin === origin
    ) {
      result.shell.origin = origin;
      result.movements = { path, origin };
    }
    return result;
  }
  for (const panel of ['accounts', 'movements'] as const) {
    const value = presentation(state[panel]);
    if (value && (value.path === undefined || value.path === path))
      result[panel] = value;
  }
  return result;
}

export function destination(
  path: string,
  panel?: Panel,
  value?: unknown,
): Entry {
  const state: Entry = { shell: { path } };
  if (isDetail(path)) {
    if (panel === 'movements' && isOrigin(location.pathname)) {
      const origin = location.pathname;
      state.shell.origin = origin;
      state.movements = { path, origin };
    }
  } else if (panel) {
    const data = presentation(value);
    if (data) state[panel] = data;
  }
  return state;
}

// Cuando el navegador expone la entrada anterior, comprobar también su URL.
// La History API clásica no permite inspeccionar las entradas vecinas.
function matchesPrevious(origin: string) {
  const navigation = (
    window as Window & {
      navigation?: {
        currentEntry?: { index: number };
        entries(): Array<{ url?: string }>;
      };
    }
  ).navigation;
  if (!navigation?.currentEntry) return history.length > 1;
  const previous = navigation.entries()[navigation.currentEntry.index - 1];
  return previous?.url === new URL(origin, location.origin).href;
}

export function panelEntry(
  panel: Panel,
  path: string,
  fallback: () => void,
): NonNullable<MountContext['entry']> {
  let returning = false;
  function returnPath(record: Entry) {
    const origin = record.shell.origin;
    if (
      origin &&
      record[panel]?.origin === origin &&
      record[panel]?.path === path &&
      matchesPrevious(origin)
    )
      return origin;
  }
  return {
    get state() {
      const record = current(path);
      if (!isDetail(path)) return record[panel];
      const origin = returnPath(record);
      return origin ? { path, origin } : undefined;
    },
    replace(value) {
      if (location.pathname !== path || isDetail(path)) return;
      const state = current(path);
      const data = presentation(value);
      if (data) state[panel] = data;
      else delete state[panel];
      history.replaceState(state, '');
    },
    back() {
      if (returning || location.pathname !== path || !isDetail(path)) return;
      returning = true;
      if (returnPath(current(path))) history.back();
      else fallback();
    },
  };
}
