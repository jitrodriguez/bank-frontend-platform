// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import type {
  Cleanup,
  LoadRemote,
  MountContext,
  RemoteModule,
} from '@bank/shell-contract';
import { startShell } from '../src/shell';

const menu = document.createElement('nav');
menu.innerHTML =
  '<a href="/cuentas">Cuentas</a><a href="/movimientos">Movimientos</a>';
const main = document.createElement('main');
let stop: Cleanup;
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
function moduleWith(mount: RemoteModule['mount']): RemoteModule {
  return { contractVersion: 1, mount };
}
const basic = moduleWith((el, ctx) => {
  el.textContent = ctx.pathname;
  return () => el.replaceChildren();
});
async function open(path: string, load: LoadRemote) {
  document.body.replaceChildren(menu, main);
  history.replaceState(null, '', path);
  stop = startShell(menu, main, load);
  await tick();
}
afterEach(() => {
  stop();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it('[AC-01] T-01 · arranca sin remotos y carga solo la sección activa', async () => {
  const load = vi.fn<LoadRemote>().mockRejectedValue(new Error('offline'));
  await open('/', load);
  expect(location.pathname).toBe('/cuentas');
  expect(main.querySelector('button')?.textContent).toBe('Reintentar');
  menu.querySelectorAll('a')[1]!.click();
  await tick();
  expect(location.pathname).toBe('/movimientos');
  expect(main.querySelector('button')?.textContent).toBe('Reintentar');
  expect(load.mock.calls).toEqual([['accounts'], ['movements']]);
});

const invalid: [string, unknown][] = [
  ['versión incompatible', { ...basic, contractVersion: 2 }],
  ['mount ausente', { contractVersion: 1 }],
  [
    'montaje fallido',
    moduleWith((el) => {
      el.textContent = 'incompleto';
      throw Error('fallo');
    }),
  ],
  ['sin limpieza', { contractVersion: 1, mount: () => null }],
];
it.each(invalid)('[AC-08] T-02 · recupera solo Vue ante %s', async (_, bad) => {
  const account = vi.fn(basic.mount);
  const load = vi
    .fn<LoadRemote>()
    .mockResolvedValueOnce(moduleWith(account))
    .mockResolvedValueOnce(bad as RemoteModule)
    .mockResolvedValue(basic);
  await open('/cuentas/acc-1', load);
  const first = main.querySelector('section')!;
  expect(first.textContent).toContain('acc-1');
  expect(main.textContent).not.toContain('incompleto');
  expect(main.querySelectorAll('[role=alert]')).toHaveLength(1);
  main.querySelector('button')!.click();
  await tick();
  expect(main.querySelector('section')).toBe(first);
  expect(account).toHaveBeenCalledOnce();
  expect(main.querySelectorAll('section')[1]?.textContent).toContain('acc-1');
  expect(load.mock.calls).toEqual([['accounts'], ['movements'], ['movements']]);
});

it.each(['resuelve', 'rechaza'])(
  '[AC-11] T-03 · ignora un remoto que %s tarde',
  async (result) => {
    let finish!: () => void;
    const late = vi.fn(basic.mount);
    const pending = new Promise<RemoteModule>((resolve, reject) => {
      finish = () =>
        result === 'resuelve'
          ? resolve(moduleWith(late))
          : reject(Error('tarde'));
    });
    let previous!: MountContext;
    const old = moduleWith((el, ctx) => {
      previous = ctx;
      return basic.mount(el, ctx);
    });
    await open(
      '/cuentas/acc-1',
      vi
        .fn<LoadRemote>()
        .mockResolvedValueOnce(old)
        .mockReturnValueOnce(pending)
        .mockResolvedValue(basic),
    );
    previous.navigate('/cuentas/acc-2');
    await tick();
    finish();
    previous.navigate('/movimientos');
    await tick();
    expect(previous.signal.aborted).toBe(true);
    expect(late).not.toHaveBeenCalled();
    expect(location.pathname).toBe('/cuentas/acc-2');
    expect(main.textContent?.match(/acc-2/g)).toHaveLength(2);
    expect(main.querySelector('[role=alert]')).toBeNull();
  },
);

it('[AC-11] T-03 · aísla la respuesta de un montaje retirado', async () => {
  let reply!: () => void;
  let previous!: MountContext;
  const old = moduleWith((el, ctx) => {
    previous = ctx;
    reply = () => {
      el.textContent = 'respuesta obsoleta';
    };
    return () => {};
  });
  await open(
    '/cuentas/acc-1',
    vi.fn<LoadRemote>().mockResolvedValueOnce(old).mockResolvedValue(basic),
  );
  previous.navigate('/cuentas/acc-2');
  await tick();
  reply();
  expect(main.textContent).not.toContain('obsoleta');
  expect(main.querySelectorAll('section')).toHaveLength(2);
});

it.each([true, false])(
  '[AC-12] T-04 · libera cada instancia una vez, excepción %s',
  async (fail) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const listeners = new Set<MountContext>();
    const cleanups: Cleanup[] = [];
    await open('/cuentas/acc-1', async (panel) =>
      moduleWith((_, ctx) => {
        listeners.add(ctx);
        const cleanup = vi.fn(() => {
          listeners.delete(ctx);
          if (fail && panel === 'accounts') throw Error('limpieza');
        });
        cleanups.push(cleanup);
        return cleanup;
      }),
    );
    expect(listeners.size).toBe(2);
    menu.querySelectorAll('a')[1]!.click();
    await tick();
    expect(listeners.size).toBe(1);
    for (const ctx of listeners) ctx.navigate('/cuentas/acc-1');
    await tick();
    expect(listeners.size).toBe(2);
    stop();
    stop();
    expect(listeners.size).toBe(0);
    expect(cleanups).toHaveLength(5);
    for (const dispose of cleanups) expect(dispose).toHaveBeenCalledOnce();
    expect(errors).toHaveBeenCalledTimes(fail ? 2 : 0);
  },
);

it('[AC-14] T-05 · conserva el menú, rechaza destinos externos y restaura sin push', async () => {
  const replace = vi.spyOn(history, 'replaceState');
  const push = vi.spyOn(history, 'pushState');
  let current!: MountContext;
  await open('/', async () =>
    moduleWith((el, ctx) => {
      current = ctx;
      return basic.mount(el, ctx);
    }),
  );
  expect(replace).toHaveBeenLastCalledWith(null, '', '/cuentas');
  for (const path of ['https://example.org', '//example.org', '/\\example.org'])
    current.navigate(path);
  expect(push).not.toHaveBeenCalled();
  current.navigate('/ruta-inexistente');
  expect(main.textContent).toContain('404');
  expect(menu.querySelectorAll('a')).toHaveLength(2);
  history.replaceState(null, '', '/cuentas/acc-2');
  window.dispatchEvent(new PopStateEvent('popstate'));
  await tick();
  expect(current.accountId).toBe('acc-2');
  expect(push).toHaveBeenCalledOnce();
});

it('[AC-06] T-14 · el aviso de registro sobrevive a un fallo del panel de destino', async () => {
  let form!: MountContext;
  const load = vi
    .fn<LoadRemote>()
    .mockResolvedValueOnce(
      moduleWith((_, ctx) => {
        form = ctx;
        return () => {};
      }),
    )
    .mockRejectedValueOnce(Error())
    .mockResolvedValue(basic);
  await open('/movimientos/nuevo', load);
  form.registered('acc-1');
  form.registered('acc-2');
  await tick();
  expect(location.pathname).toBe('/cuentas/acc-1');
  expect(main.textContent).toContain('registrado correctamente');
  main.querySelector('button')!.click();
  await tick();
  expect(main.textContent).toContain('registrado correctamente');
  expect(load).toHaveBeenCalledTimes(4);
});
it('[AC-05] T-20 · conserva el estado por panel y descarta escrituras de montajes anteriores', async () => {
  const contexts: Record<string, MountContext> = {};
  await open('/cuentas/acc-1', async (panel) =>
    moduleWith((el, ctx) => {
      contexts[panel] = ctx;
      return basic.mount(el, ctx);
    }),
  );
  const accounts = contexts.accounts!.entry!;
  const movements = contexts.movements!;
  accounts.replace({ expanded: true });
  movements.entry!.replace({ search: 'Mercado', scrollY: 85 });
  expect(accounts.state).toEqual({ expanded: true });
  expect(movements.entry!.state).toEqual({ search: 'Mercado', scrollY: 85 });
  movements.entry!.replace({ balanceCents: 1234 });
  expect(movements.entry!.state).toBeUndefined();
  movements.entry!.replace({ nested: { token: 'secret' } });
  expect(movements.entry!.state).toBeUndefined();
  movements.entry!.replace({ search: '0000 0000 0000 0000' });
  expect(movements.entry!.state).toBeUndefined();
  movements.entry!.replace({ path: '/cuentas/acc-2', scrollY: 9 });
  expect(movements.entry!.state).toBeUndefined();
  movements.entry!.replace({ search: 'Mercado' });
  const detail = '/movimientos/mov-2';
  movements.navigate(detail, { path: detail, origin: 'https://example.org' });
  await tick();
  expect(contexts.movements!.entry!.state).toEqual({
    path: detail,
    origin: '/cuentas/acc-1',
  });
  expect(history.state.accounts).toBeUndefined();
  movements.entry!.replace({ search: 'obsoleto' });
  accounts.back();
  expect(history.state.movements).toEqual({
    path: detail,
    origin: '/cuentas/acc-1',
  });
});

it.each([
  'https://example.org',
  '//example.org',
  '/cuentas/%2Fexterna',
  '/cuentas/..',
  '/movimientos/nuevo',
  '/cuentas/acc-2?x=1',
])('[AC-05] T-22 · rechaza retorno %s', async (origin) => {
  let ctx!: MountContext;
  const back = vi.spyOn(history, 'back');
  const path = '/movimientos/mov-1';
  await open(path, async () =>
    moduleWith((el, c) => {
      ctx = c;
      return basic.mount(el, c);
    }),
  );
  history.replaceState(
    { shell: { path, origin }, movements: { path, origin } },
    '',
  );
  expect(ctx.entry!.state).toBeUndefined();
  ctx.entry!.back();
  await tick();
  expect(back).not.toHaveBeenCalled();
  expect(location.pathname).toBe('/movimientos');
  expect(ctx.entry!.state).toBeUndefined();
});

it('[AC-05] conserva el origen con un UUID de movimiento terminado en doce cifras', async () => {
  let ctx!: MountContext;
  await open('/cuentas/acc-1', async () =>
    moduleWith((el, context) => {
      ctx = context;
      return basic.mount(el, context);
    }),
  );
  const path = '/movimientos/abcdefab-cdef-4321-aaaa-123456789012';
  ctx.navigate(path);
  await tick();
  expect(ctx.entry?.state).toEqual({ path, origin: '/cuentas/acc-1' });
});
