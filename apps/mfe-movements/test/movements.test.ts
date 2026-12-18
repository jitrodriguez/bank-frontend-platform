// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, type Context } from '../src/index';
import { start } from '../src/standalone';
import { listState, safeSearch } from '../src/presentation';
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
  expect(navigate).toHaveBeenCalledWith(detail, { path: detail, origin: list });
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

function entry(state?: unknown) {
  return { state, replace: vi.fn(), back: vi.fn() };
}
const accountPath = '/cuentas/acc-2';
it('AC-12 · guarda el filtro antes de salir y delega el regreso al Shell', async () => {
  const current = entry();
  response([coffee, deposit]);
  show(accountPath, { mode: 'integrated', accountId: 'acc-2', entry: current });
  await visible('Depósito');
  expect(panel.textContent).not.toContain('Café');
  fill('input', ' Depó ');
  panel.querySelector<HTMLAnchorElement>('a.row')!.click();
  expect(current.replace).toHaveBeenCalledWith({
    path: accountPath,
    search: ' Depó ',
    scrollY: 0,
  });
  expect(current.replace).toHaveBeenCalledBefore(navigate);
  expect(navigate).toHaveBeenCalledWith(detail, {
    path: detail,
    origin: accountPath,
  });
  const target = entry({ path: detail, origin: accountPath });
  response(deposit);
  show(detail, { mode: 'integrated', entry: target });
  await visible('Volver a mi cuenta');
  const link = panel.querySelector<HTMLAnchorElement>('a.back')!;
  expect(link.pathname).toBe(accountPath);
  link.click();
  expect(target.back).toHaveBeenCalledTimes(1);
  expect(navigate).toHaveBeenCalledTimes(1);
});

it('AC-13 · Vue autónomo conserva la entrada al volver, avanzar y retroceder', async () => {
  history.replaceState(null, '', list);
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  try {
    response([coffee, deposit]);
    dispose = start(panel);
    await visible('Café');
    fill('input', 'Depó');
    response(deposit);
    panel.querySelectorAll<HTMLAnchorElement>('a.row')[1]!.click();
    await visible('Detalle de movimiento');
    expect(history.state.movements).toEqual({ path: detail, origin: list });
    response([coffee, deposit]);
    panel.querySelector<HTMLAnchorElement>('a.back')!.click();
    const checkList = async () => {
      await vi.waitFor(() =>
        expect(panel.querySelector<HTMLInputElement>('input')?.value).toBe(
          'Depó',
        ),
      );
      expect(location.pathname).toBe(list);
      expect(panel.textContent).not.toContain('Café');
      expect(panel.querySelectorAll('a.row')).toHaveLength(1);
    };
    await checkList();
    response(deposit);
    history.forward();
    await visible('Detalle de movimiento');
    expect(location.pathname).toBe(detail);
    response([coffee, deposit]);
    history.back();
    await checkList();
    expect(send).toHaveBeenCalledTimes(5);
  } finally {
    scroll.mockRestore();
  }
});

it.each([
  undefined,
  { path: list, origin: accountPath },
  { path: detail, origin: '/cuentas/../otro' },
])('AC-14 · descarta un origen inválido %j', async (state) => {
  response(deposit);
  const current = entry(state);
  show(detail, { mode: 'integrated', entry: current });
  await visible('Volver a movimientos');
  const link = panel.querySelector<HTMLAnchorElement>('a.back')!;
  expect(link.pathname).toBe(list);
  link.click();
  expect(current.back).toHaveBeenCalledTimes(1);
  expect(navigate).not.toHaveBeenCalled();
});

it('AC-14 · acceso autónomo directo y compatibilidad sin entry', async () => {
  history.replaceState(null, '', detail);
  response(deposit);
  dispose = start(panel);
  await visible('Volver a movimientos');
  response([]);
  panel.querySelector<HTMLAnchorElement>('a.back')!.click();
  await visible('Aún no hay movimientos');
  expect(location.pathname).toBe(list);
  response(deposit);
  show(detail, { mode: 'integrated' });
  panel.querySelector<HTMLAnchorElement>('a.back')!.click();
  expect(navigate).toHaveBeenCalledWith(list);
});

it('AC-12 y AC-14 · ignora estados ajenos, valores inválidos y filtros sensibles', () => {
  const saved = { path: accountPath, search: 'Café', scrollY: 120 };
  expect(listState(saved, accountPath, 'acc-1')).toBeUndefined();
  expect(listState(saved, list)).toBeUndefined();
  for (const scrollY of [-1, Infinity, '12', NaN])
    expect(
      listState({ ...saved, scrollY }, accountPath, 'acc-2'),
    ).toBeUndefined();
  for (const text of ['1234 5678 9000', 'clave 123', 'a'.repeat(1025)])
    expect(safeSearch(text)).toBe('');
});

it('AC-15 · espera al render, acota la posición y cancela al desmontar', async () => {
  const frame = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(45);
  const cancel = vi.spyOn(window, 'cancelAnimationFrame');
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const root = document.documentElement;
  Object.defineProperty(root, 'scrollHeight', {
    value: innerHeight + 90,
    configurable: true,
  });
  try {
    const current = entry({ path: accountPath, search: 'Depó', scrollY: 180 });
    const open = () =>
      show(accountPath, {
        mode: 'integrated',
        accountId: 'acc-2',
        entry: current,
      });
    let finish!: (response: Response) => void;
    send.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    open();
    await visible('Cargando');
    expect(frame).not.toHaveBeenCalled();
    finish(Response.json([coffee, deposit]));
    await vi.waitFor(() => expect(frame).toHaveBeenCalledTimes(1));
    expect(panel.querySelector<HTMLInputElement>('input')!.value).toBe('Depó');
    expect(panel.querySelector('li')!.textContent).toContain('Depósito');
    expect(scroll).not.toHaveBeenCalled();
    frame.mock.calls[0]![0](0);
    expect(scroll).toHaveBeenCalledWith(0, 90);
    expect(send).toHaveBeenCalledTimes(1);
    response([deposit]);
    open();
    await vi.waitFor(() => expect(frame).toHaveBeenCalledTimes(2));
    dispose?.();
    dispose = undefined;
    expect(cancel).toHaveBeenCalledWith(45);
    frame.mock.calls[1]![0](1);
    expect(scroll).toHaveBeenCalledTimes(1);
  } finally {
    Reflect.deleteProperty(root, 'scrollHeight');
    vi.restoreAllMocks();
  }
});
