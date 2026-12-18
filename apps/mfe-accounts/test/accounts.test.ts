// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, contractVersion } from '../src/index';
const daily = {
  id: 'acc-1',
  name: 'Cuenta diaria',
  balanceCents: 125000,
  currency: 'PEN',
};
const savings = {
  id: 'acc-2',
  name: 'Ahorros',
  balanceCents: 85000,
  currency: 'USD',
};
const get = vi.fn<typeof fetch>();
const navigate = vi.fn();
const panel = document.createElement('div');
let dispose: () => void;
const visible = (text: string) =>
  vi.waitFor(() => expect(panel.textContent).toContain(text));
function show(pathname = '/cuentas') {
  dispose = mount(panel, {
    mode: 'integrated',
    pathname,
    signal: new AbortController().signal,
    navigate,
  });
}
beforeEach(() => {
  document.body.replaceChildren(panel);
  vi.stubGlobal('fetch', get.mockReset());
  navigate.mockReset();
});
afterEach(() => {
  dispose?.();
  vi.unstubAllGlobals();
});
it('AC-01 y AC-02 · lista monedas y navega con el id técnico', async () => {
  get
    .mockResolvedValueOnce(Response.json([daily, savings]))
    .mockResolvedValueOnce(Response.json(savings));
  show();
  await visible('S/ 1,250.00');
  await visible('US$ 850.00');
  panel.querySelectorAll('a')[1]!.click();
  expect(navigate).toHaveBeenCalledWith('/cuentas/acc-2');
  dispose();
  show('/cuentas/acc-2');
  await visible('Dólares (USD)');
  panel.querySelector('a')!.click();
  expect(navigate).toHaveBeenLastCalledWith('/cuentas');
  expect(get.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
    '/api/accounts',
    '/api/accounts/acc-2',
  ]);
});
it('AC-03 · distingue carga y vacío', async () => {
  let finish!: (r: Response) => void;
  get.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  show();
  await visible('Cargando cuentas');
  finish(Response.json([]));
  await visible('Aún no tienes cuentas');
  expect(panel.querySelector('[role=alert]')).toBeNull();
});
it.each(['/cuentas', '/cuentas/acc-1'])(
  'AC-04 · reintento manual en %s',
  async (path) => {
    get
      .mockResolvedValueOnce(Response.json({}, { status: 500 }))
      .mockResolvedValueOnce(
        Response.json(path === '/cuentas' ? [daily] : daily),
      );
    show(path);
    await visible('Reintentar');
    window.dispatchEvent(new Event('focus'));
    expect(get).toHaveBeenCalledTimes(1);
    panel.querySelector('button')!.click();
    await visible('Cuenta diaria');
    expect(get).toHaveBeenCalledTimes(2);
  },
);
it('AC-05 · detalle inexistente', async () => {
  get.mockResolvedValueOnce(Response.json({}, { status: 404 }));
  show('/cuentas/no-existe');
  await visible('Esta cuenta no existe');
  expect(panel.querySelector('a')?.pathname).toBe('/cuentas');
});
it('AC-06 y AC-07 · limpia y descarta respuestas tardías', async () => {
  expect(contractVersion).toBe(1);
  const adjacent = document.createElement('aside');
  adjacent.textContent = 'Movimientos';
  document.body.append(adjacent);
  let finish!: (r: Response) => void;
  get
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce(Response.json(savings));
  show('/cuentas/acc-1');
  await visible('Cargando cuenta');
  dispose();
  expect(get.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  expect(panel.innerHTML).toBe('');
  show('/cuentas/acc-2');
  await visible('Ahorros');
  finish(Response.json(daily));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(panel.textContent).not.toContain('Cuenta diaria');
  expect(panel.querySelectorAll('article')).toHaveLength(1);
  expect(adjacent.outerHTML).toBe('<aside>Movimientos</aside>');
});
it('rechaza un detalle de otra cuenta', async () => {
  get.mockResolvedValueOnce(Response.json(savings));
  show('/cuentas/acc-1');
  await visible('Reintentar');
  expect(panel.textContent).not.toContain('Ahorros');
});
