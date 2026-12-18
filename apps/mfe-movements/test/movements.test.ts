// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, type Context } from '../src/index';
import { cents } from '../src/data';
const account = { id: 'acc-1', name: 'Diaria', currency: 'PEN' };
const debit = {
  accountId: 'acc-1',
  type: 'debit',
  amountCents: 550,
  concept: 'Café',
};
const coffee = {
  ...debit,
  id: 'mov-3',
  currency: 'PEN',
  createdAt: '2026-01-12T15:00:00Z',
};
const deposit = {
  ...coffee,
  id: 'mov-1',
  type: 'credit',
  currency: 'USD',
  accountId: 'acc-2',
  concept: 'Depósito',
  amountCents: 10000,
};
// El cliente captura fetch al inicializar el módulo.
const send = vi.hoisted(() => {
  const transport = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', transport);
  return transport;
});
const registered = vi.fn();
const navigate = vi.fn();
const panel = document.createElement('div');
const list = '/movimientos',
  form = list + '/nuevo',
  detail = list + '/mov-1';
let dispose: (() => void) | undefined;
function show(pathname = list, options: Partial<Context> = {}) {
  dispose?.();
  dispose = mount(panel, {
    mode: 'standalone',
    pathname,
    signal: new AbortController().signal,
    navigate,
    registered,
    ...options,
  });
}
const visible = (text: string) =>
  vi.waitFor(() => expect(panel.textContent).toContain(text));
const response = (value: unknown, status = 200) =>
  send.mockResolvedValueOnce(Response.json(value, { status }));
function fill(selector: string, value: string) {
  const el = panel.querySelector<HTMLInputElement>(selector)!;
  el.value = value;
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input'));
}
function submit() {
  panel
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}
async function prepare() {
  response([account]);
  show(form);
  await visible('Diaria');
  fill('select', 'acc-1');
  panel.querySelector<HTMLInputElement>('input[value=debit]')!.click();
  fill('[inputmode]', '5,50');
  fill('[placeholder^=Ej]', ' Café ');
}
beforeEach(() => {
  document.body.replaceChildren(panel);
  send.mockReset();
  registered.mockReset();
  navigate.mockReset();
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
});
it('AC-01 y AC-02 · listado y detalle', async () => {
  response([coffee, deposit]);
  show();
  await visible('− S/ 5.50');
  expect(panel.textContent).toContain('+ US$ 100.00');
  panel
    .querySelectorAll('li a')[1]!
    .dispatchEvent(new MouseEvent('click', { cancelable: true }));
  expect(navigate).toHaveBeenCalledWith(detail);
  response(deposit);
  show(detail);
  await visible('acc-2');
  expect(panel.textContent).toContain('Abono');
});
it.each([list, detail, form])('AC-03 · reintento de %s', async (path) => {
  response({}, 500);
  show(path);
  expect(panel.textContent).toContain('Cargando');
  await visible('Reintentar');
  window.dispatchEvent(new Event('focus'));
  expect(send).toHaveBeenCalledTimes(1);
  response(path === form ? [account] : path === list ? [deposit] : deposit);
  panel.querySelector('button')!.click();
  await visible(path === form ? 'Diaria' : 'Depósito');
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[1]?.[0]).toBe(send.mock.calls[0]?.[0]);
});
it('AC-04 y AC-05 · vacío, 404 y sin cuentas', async () => {
  response([]);
  show();
  await visible('Aún no hay');
  response({}, 404);
  show(detail);
  await visible('no existe');
  response([]);
  show(form);
  await visible('No hay cuentas');
  expect(panel.querySelector('form')).toBeNull();
});
it('AC-05 · rechaza campos vacíos y cantidades inseguras', async () => {
  for (const invalid of ['0', '-2', '0.009', '90071992547409.92', '1e2', ''])
    expect(cents(invalid)).toBe(0);
  expect(cents('0.29')).toBe(29);
  response([account]);
  show(form);
  await visible('Diaria');
  submit();
  await visible('Escribe un concepto');
  expect(panel.querySelectorAll('[role=alert]')).toHaveLength(4);
  expect(send).toHaveBeenCalledTimes(1);
});
it('AC-06 y AC-08 · bloquea dos envíos síncronos', async () => {
  await prepare();
  let finish!: (r: Response) => void;
  send.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  submit();
  submit();
  await visible('Registrando');
  expect(panel.querySelector('button')!.disabled).toBe(true);
  expect(send).toHaveBeenCalledTimes(2);
  expect(JSON.parse(String(send.mock.calls[1]?.[1]?.body))).toEqual(debit);
  finish(Response.json(coffee, { status: 201 }));
  await vi.waitFor(() => expect(registered).toHaveBeenCalledWith('acc-1'));
  expect(registered).toHaveBeenCalledTimes(1);
});
it('AC-09 · conserva campos al rechazar y bloquea tras perder la respuesta', async () => {
  await prepare();
  response({}, 400);
  submit();
  await visible('Registro rechazado');
  expect(panel.querySelector<HTMLInputElement>('[inputmode]')!.value).toBe(
    '5,50',
  );
  send.mockRejectedValueOnce(new TypeError('offline'));
  submit();
  await visible('No pudimos confirmar');
  submit();
  expect(send).toHaveBeenCalledTimes(3);
  expect(registered).not.toHaveBeenCalled();
});
it('AC-07 y AC-10 · recupera solo la lectura tras el alta', async () => {
  await prepare();
  response(coffee, 201);
  response({}, 500);
  registered.mockImplementation(() => show(list, { confirmed: true }));
  submit();
  await visible('Reintentar');
  expect(panel.textContent).toContain('registrado correctamente');
  response([coffee]);
  panel.querySelector('button')!.click();
  await visible('Café');
  expect(panel.querySelectorAll('li')).toHaveLength(1);
  expect(send.mock.calls.map((c) => c[1]?.method)).toEqual([
    'GET',
    'POST',
    'GET',
    'GET',
  ]);
});
it('AC-08 y AC-11 · aísla cuentas y cancela la lectura anterior', async () => {
  let finish!: (r: Response) => void;
  send.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  show('/cuentas/acc-1', { mode: 'integrated', accountId: 'acc-1' });
  response([coffee, deposit]);
  show('/cuentas/acc-2', { mode: 'integrated', accountId: 'acc-2' });
  expect(send.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  await visible('Depósito');
  finish(Response.json([coffee]));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(panel.textContent).not.toContain('Café');
  expect(panel.querySelector('header')).toBeNull();
});
