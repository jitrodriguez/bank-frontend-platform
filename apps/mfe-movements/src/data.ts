import { createHttpClient } from '@bank/http-client';
export type Account = { id: string; name: string; currency: 'PEN' | 'USD' };
export type Entry = {
  accountId: string;
  concept: string;
  type: 'credit' | 'debit';
  amountCents: number;
};
export type Movement = Entry & {
  id: string;
  currency: Account['currency'];
  createdAt: string;
};
export function cents(text: string) {
  const parts = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!parts) return 0;
  const n = Number(parts[1] + (parts[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(n) ? n : 0;
}
export function amount(m: Movement) {
  return [
    m.type === 'debit' ? '−' : '+',
    m.currency === 'PEN' ? 'S/' : 'US$',
    Math.floor(m.amountCents / 100).toLocaleString('es-PE') +
      '.' +
      String(m.amountCents % 100).padStart(2, '0'),
  ].join(' ');
}
const formatter = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'medium',
  timeZone: 'America/Lima',
});
export const date = (m: Movement) => formatter.format(new Date(m.createdAt));
function valid(m: Movement) {
  if (
    !m ||
    typeof m.id !== 'string' ||
    !m.id ||
    typeof m.accountId !== 'string' ||
    !m.accountId ||
    typeof m.concept !== 'string' ||
    !['credit', 'debit'].includes(m.type) ||
    !['PEN', 'USD'].includes(m.currency) ||
    !Number.isSafeInteger(m.amountCents) ||
    m.amountCents <= 0 ||
    !Number.isFinite(Date.parse(m.createdAt))
  )
    throw Error('Movimiento inválido');
  return m;
}
export const client = createHttpClient({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3001/api',
  timeout: 12000,
});
export async function read(
  path: string,
  accountId: string | undefined,
  signal: AbortSignal,
) {
  const route = path.replace(/\/$/, '');
  if (route === '/movimientos/nuevo') {
    const accounts = await client.get<Account[]>('/accounts', { signal });
    if (
      !Array.isArray(accounts) ||
      accounts.some(
        (a) => !a?.id || !a.name || !['USD', 'PEN'].includes(a.currency),
      )
    )
      throw Error('Cuentas inválidas');
    return { view: 'form' as const, accounts };
  }
  if (route === '/movimientos' || accountId !== undefined) {
    const all = await client.get<Movement[]>('/movements', { signal });
    const items = all
      .map(valid)
      .filter((m) => accountId === undefined || m.accountId === accountId);
    return { view: 'list' as const, items };
  }
  const part = /^\/movimientos\/([^/]+)$/.exec(route)?.[1];
  if (!part) return { view: 'missing' as const };
  const id = decodeURIComponent(part);
  const item = valid(
    await client.get<Movement>('/movements/' + encodeURIComponent(id), {
      signal,
    }),
  );
  if (item.id !== id) throw Error('Referencia incorrecta');
  return { view: 'detail' as const, item };
}
export function register(entry: Entry) {
  return client.post<Movement, Entry>('/movements', entry).then((m) => {
    if (valid(m).accountId !== entry.accountId)
      throw Error('Registro sin confirmar');
    return m;
  });
}
