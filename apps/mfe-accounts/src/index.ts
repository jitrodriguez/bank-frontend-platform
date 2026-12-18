import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createHttpClient } from '@bank/http-client';
import { Panel } from './Panel';
export const contractVersion = 1;
export interface Context {
  readonly mode: 'standalone' | 'integrated';
  readonly pathname: string;
  readonly accountId?: string;
  readonly signal: AbortSignal;
  readonly navigate: (path: string) => void;
}
export interface Account {
  id: string;
  name: string;
  currency: 'PEN' | 'USD';
  balanceCents: number;
}
function account(value: unknown): Account {
  if (
    !value ||
    typeof value !== 'object' ||
    !(
      'id' in value &&
      typeof value.id === 'string' &&
      value.id &&
      !['.', '..'].includes(value.id)
    ) ||
    !('name' in value && typeof value.name === 'string' && value.name.trim()) ||
    !(
      'currency' in value &&
      (value.currency === 'PEN' || value.currency === 'USD')
    ) ||
    !(
      'balanceCents' in value &&
      typeof value.balanceCents === 'number' &&
      Number.isSafeInteger(value.balanceCents)
    )
  )
    throw new Error('Cuenta inválida');
  return {
    id: value.id,
    name: value.name,
    currency: value.currency,
    balanceCents: value.balanceCents,
  };
}
function selected(path: string) {
  const match = /^\/cuentas(?:\/([^/]+))?\/?$/.exec(path);
  if (!match) return null;
  try {
    return match[1] ? decodeURIComponent(match[1]) : undefined;
  } catch {
    return null;
  }
}
export function mount(container: HTMLElement, context: Context) {
  const id = selected(context.pathname);
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, context.signal]);
  const client = createHttpClient({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3001/api',
    timeout: 12000,
  });
  const resource = client.resource(async () => {
    if (id) {
      const item = account(
        await client.get('/accounts/' + encodeURIComponent(id), { signal }),
      );
      if (item.id !== id) throw new Error('Referencia incorrecta');
      return [item];
    }
    const items = await client.get('/accounts', { signal });
    if (!Array.isArray(items)) throw new Error('Lista inválida');
    return items.map(account);
  });
  const root = createRoot(container);
  const load = () => {
    if (!signal.aborted)
      void resource.execute().catch(() => {
        /* El recurso publica el error para el panel. */
      });
  };
  if (id !== null) load();
  const unsubscribe = resource.subscribe((state) => {
    if (!signal.aborted)
      root.render(createElement(Panel, { context, state, load, id }));
  });
  return () => {
    unsubscribe();
    controller.abort();
    root.unmount();
  };
}
