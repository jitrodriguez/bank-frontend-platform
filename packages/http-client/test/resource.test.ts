import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test, vi, afterEach } from 'vitest';
import {
  createHttpClient,
  isHttpClientError,
  type Resource,
  type ResourceState,
  type HttpClientError,
} from '@bank/http-client';

const originalReportError = globalThis.reportError;
const originalQueue = globalThis.queueMicrotask;

afterEach(() => {
  vi.useRealTimers();
});
const { Response, AbortController } = globalThis;
const json = (value: unknown) => Response.json(value);
const unavailable = () => new Response(null, { status: 503 });

function fixture() {
  const requests: (PromiseWithResolvers<Response> &
    RequestInit & { url: string })[] = [];
  const client = createHttpClient({
    baseURL: '/api',
    fetch(url, init) {
      const deferred = Promise.withResolvers<Response>();
      requests.push({ url: String(url), ...init, ...deferred });
      return deferred.promise;
    },
  });
  const list = () => client.resource(() => client.get('/accounts'));
  return { client, requests, list };
}

function watch<A extends unknown[], T>(resource: Resource<A, T>) {
  const states: ResourceState<T>[] = [];
  const unsubscribe = resource.subscribe((state) => {
    assert.equal(resource.getState(), state);
    states.push(state);
  });
  return { states, unsubscribe };
}

const snapshot = (
  data?: unknown,
  loading = false,
  error?: HttpClientError,
) => ({
  data,
  loading,
  error,
});
async function rejected(promise: Promise<unknown>, type: string) {
  let failure: HttpClientError | undefined;
  await assert.rejects(promise, (error) => {
    assert.ok(isHttpClientError(error));
    assert.equal(error.type, type);
    failure = error;
    return true;
  });
  assert.ok(failure);
  return failure;
}

test('[AC-01] lectura estable, inicio sin envío y avisos completos', async () => {
  const { list, requests } = fixture();
  const r = list();
  const { states } = watch(r);
  assert.equal(requests.length, 0);
  assert.equal(r.getState(), states[0]);
  const pending = r.execute();
  requests[0]!.resolve(json([{ id: 1 }]));
  assert.equal(await pending, r.getState().data);
  assert.deepEqual(states, [
    snapshot(),
    snapshot(undefined, true),
    snapshot([{ id: 1 }]),
  ]);
  assert.ok(states.every(Object.isFrozen));
});

test('[AC-02] dos instancias de la misma ruta son independientes', async () => {
  const { list, requests } = fixture();
  const a = list(),
    b = list();
  const first = watch(a),
    second = watch(b);
  const p = a.execute(),
    q = b.execute();
  requests[0]!.resolve(unavailable());
  const error = await rejected(p, 'HTTP');
  assert.equal(error.type, 'HTTP');
  assert.equal(error.status, 503);
  assert.deepEqual(b.getState(), snapshot(undefined, true));
  requests[1]!.resolve(json([]));
  await q;
  assert.deepEqual(first.states, [
    snapshot(),
    snapshot(undefined, true),
    snapshot(undefined, false, error),
  ]);
  assert.deepEqual(second.states, [
    snapshot(),
    snapshot(undefined, true),
    snapshot([]),
  ]);
});

for (const failA of [false, true]) {
  for (const order of ['A', 'B', 'B503']) {
    const ac = order === 'A' ? 'AC-03' : 'AC-04';
    test(`[${ac}] termina primero ${order}, A ${failA ? 'falla' : 'resuelve'}`, async () => {
      const { requests, list } = fixture();
      const r = list();
      const { states } = watch(r);
      const a = r.execute(),
        b = r.execute();
      const loading = r.getState();
      async function finishA() {
        if (failA) {
          requests[0]!.reject(new Error('offline'));
          await rejected(a, 'NETWORK');
        } else {
          requests[0]!.resolve(json(1));
          assert.equal(await a, 1);
        }
      }
      if (order === 'A') {
        await finishA();
        assert.equal(r.getState(), loading);
        assert.deepEqual(loading, snapshot(undefined, true));
      }
      if (order === 'B503') {
        requests[1]!.resolve(unavailable());
        const error = await rejected(b, 'HTTP');
        assert.equal(r.getState().error, error);
        assert.equal(r.getState().data, undefined);
      } else {
        requests[1]!.resolve(json(2));
        assert.equal(await b, 2);
        assert.deepEqual(r.getState(), snapshot(2));
      }
      const final = r.getState();
      assert.equal(final.loading, false);
      if (order !== 'A') await finishA();
      assert.equal(r.getState(), final);
      assert.deepEqual(states, [snapshot(), loading, final]);
    });
  }
}

for (const type of ['TIMEOUT', 'ABORT'] as const) {
  const ac = type === 'TIMEOUT' ? 'AC-05' : 'AC-09';
  test(`[${ac}] conserva datos tras ${type} y recupera con cero`, async () => {
    const { client, requests } = fixture();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const r = client.resource((signal?: AbortSignal, timeout?: number) =>
      client.get('accounts', {
        ...(signal && { signal }),
        ...(timeout !== undefined && { timeout }),
      }),
    );
    const initial = r.execute();
    requests[0]!.resolve(json(7));
    await initial;
    const { states } = watch(r);
    const controller = new AbortController();
    const p = r.execute(controller.signal, type === 'TIMEOUT' ? 5 : undefined);
    if (type === 'TIMEOUT') vi.advanceTimersByTime(5);
    else controller.abort();
    const error = await rejected(p, type);
    assert.equal(r.getState().error, error);
    const retry = r.execute();
    requests[2]!.resolve(json(0));
    await retry;
    assert.deepEqual(states, [
      snapshot(7),
      snapshot(7, true),
      snapshot(7, false, error),
      snapshot(7, true),
      snapshot(0),
    ]);
  });
}

test('[AC-05] normaliza excepciones y rechazos externos con su causa', async () => {
  const { client } = fixture();
  const cause = new Error('private details');
  for (const fn of [
    () => {
      throw cause;
    },
    async () => {
      throw cause;
    },
  ]) {
    const r = client.resource(fn);
    const error = await rejected(r.execute(), 'VALIDATION');
    assert.equal(error.cause, cause);
    assert.ok(!error.message.includes(cause.message));
    assert.equal(r.getState().error, error);
    assert.equal(r.getState().loading, false);
  }
});

test('[AC-06] reemplaza datos con 204, 205 y valores falsos', async () => {
  for (const [response, value] of [
    [new Response(null, { status: 204 }), undefined],
    [new Response(null, { status: 205 }), undefined],
    ...[false, null, 0].map((v) => [json(v), v] as const),
  ] as const) {
    const { requests, list } = fixture();
    const r = list();
    const a = r.execute();
    requests[0]!.resolve(json(7));
    await a;
    const b = r.execute();
    requests[1]!.resolve(response);
    await b;
    assert.deepEqual(r.getState(), snapshot(value));
  }
});

test('[AC-07] baja repetida durante una carga y altas de una misma función', async () => {
  const { requests, list } = fixture();
  const r = list();
  const p = r.execute();
  const a = watch(r),
    b = watch(r);
  let count = 0;
  const same = () => count++;
  const off = r.subscribe(same);
  r.subscribe(same);
  off();
  off();
  a.unsubscribe();
  a.unsubscribe();
  requests[0]!.resolve(json(1));
  await p;
  const q = r.execute();
  requests[1]!.resolve(json(2));
  await q;
  assert.deepEqual(a.states, [snapshot(undefined, true)]);
  assert.equal(b.states.length, 4);
  assert.equal(count, 5);
});

test('[AC-08] última baja sin aborto y nueva alta sin envío', async () => {
  const { requests, client } = fixture();
  const controller = new AbortController();
  const r = client.resource(() =>
    client.get('accounts', { signal: controller.signal }),
  );
  const a = r.execute();
  const seen: ResourceState<unknown>[] = [];
  const observer = (s: ResourceState<unknown>) => seen.push(s);
  r.subscribe(observer)();
  requests[0]!.resolve(json(3));
  assert.equal(await a, 3);
  assert.equal(requests[0]!.signal?.aborted, false);
  assert.equal(seen.length, 1);
  r.subscribe(observer);
  assert.equal(requests.length, 1);
  const b = r.execute();
  requests[1]!.resolve(json(4));
  await b;
  assert.deepEqual(seen, [
    snapshot(undefined, true),
    snapshot(3),
    snapshot(3, true),
    snapshot(4),
  ]);
});

test('[AC-07] alta y baja durante el aviso y ejecución anidada', async () => {
  const { client } = fixture();
  const r = client.resource(async (x: number) => x);
  let nested: Promise<number> | undefined,
    late: ReturnType<typeof watch<[number], number>> | undefined;
  r.subscribe((s) => {
    if (s.data === 1 && !s.loading) {
      off();
      late = watch(r);
      nested = r.execute(2);
    }
  });
  const early = watch(r);
  const off = early.unsubscribe;
  const other = watch(r);
  await r.execute(1);
  assert.ok(nested && late);
  await nested;
  assert.equal(early.states.length, 2);
  assert.deepEqual(late.states, [snapshot(1), snapshot(1, true), snapshot(2)]);
  assert.deepEqual(other.states, [...early.states, ...late.states]);
});

test('[AC-08] aísla excepciones de observadores y deshace el alta fallida', async () => {
  const { client, requests } = fixture();
  const r = client.resource(() => client.post('movements', {}));
  const cause = new Error('observer');
  const fail = () => {
    throw cause;
  };
  assert.throws(
    () => r.subscribe(fail),
    (e) => e === cause,
  );
  const reports: unknown[] = [];
  vi.stubGlobal('reportError', (e: unknown) => reports.push(e));
  r.subscribe((s) => {
    if (s.data) fail();
  });
  const other = watch(r);
  const p = r.execute();
  requests[0]!.resolve(json(1));
  assert.equal(await p, 1);
  assert.deepEqual(reports, [cause]);
  assert.deepEqual(other.states.at(-1), snapshot(1));
});

test('[AC-08] sin reportError comunica la excepción en una microtarea aislada', () => {
  const child = spawnSync(
    globalThis.process.execPath,
    [
      '--experimental-strip-types',
      fileURLToPath(new URL('./observer.ts', import.meta.url)),
    ],
    {
      encoding: 'utf8',
      timeout: 5000,
      cwd: new globalThis.URL('../', import.meta.url),
    },
  );
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout.trim(), 'observer\n1');
});

test('[AC-11] el fallo del refresco no repite el registro confirmado', async () => {
  const { client, requests } = fixture();
  const list = client.resource(() => client.get('/movements'));
  const register = client.resource((body) => client.post('/movements', body));
  const body = {
    accountId: 'acc-1',
    amountCents: 15000,
    type: 'credit',
    concept: 'Depósito en efectivo',
  };
  const movement = { ...body, id: 'm1' };
  const initial = list.execute();
  requests[0]!.resolve(json([]));
  await initial;
  const p = register.execute(body);
  assert.equal(register.getState().loading, true);
  assert.deepEqual(list.getState(), snapshot([]));
  assert.deepEqual(JSON.parse(String(requests[1]!.body)), body);
  requests[1]!.resolve(Response.json(movement, { status: 201 }));
  assert.deepEqual(await p, movement);
  const refresh = list.execute();
  requests[2]!.resolve(unavailable());
  const error = await rejected(refresh, 'HTTP');
  assert.equal(error.type, 'HTTP');
  assert.equal(error.status, 503);
  assert.deepEqual(list.getState(), snapshot([], false, error));
  assert.deepEqual(register.getState(), snapshot(movement));
  const retry = list.execute();
  requests[3]!.resolve(json([movement]));
  assert.deepEqual(await retry, [movement]);
  assert.deepEqual(
    requests.map((r) => r.method),
    ['GET', 'POST', 'GET', 'GET'],
  );
  assert.ok(requests.every((r) => r.url === '/api/movements'));
});

test('[AC-12] dos POST explícitos conservan ambas promesas', async () => {
  const { client, requests } = fixture();
  const r = client.resource((body) => client.post('/movements', body));
  const { states } = watch(r);
  const a = r.execute({ amountCents: 100 }),
    b = r.execute({ amountCents: 100 });
  assert.deepEqual(
    requests.map((r) => r.method),
    ['POST', 'POST'],
  );
  assert.equal(requests[0]!.body, requests[1]!.body);
  requests[1]!.resolve(json({ id: 2 }));
  assert.deepEqual(await b, { id: 2 });
  requests[0]!.resolve(json({ id: 1 }));
  assert.deepEqual(await a, { id: 1 });
  assert.deepEqual(states, [
    snapshot(),
    snapshot(undefined, true),
    snapshot({ id: 2 }),
  ]);
});

test('[AC-07] descarta la actualización intermedia de dos ejecuciones anidadas', async () => {
  const { client } = fixture();
  const resource = client.resource(async (n: number) => n);
  const nested: Promise<number>[] = [];
  resource.subscribe(({ data, loading }) => {
    if (data === 1 && !loading)
      nested.push(resource.execute(2), resource.execute(3));
  });
  const { states } = watch(resource);
  await resource.execute(1);
  assert.deepEqual(await Promise.all(nested), [2, 3]);
  assert.deepEqual(states, [
    snapshot(),
    snapshot(undefined, true),
    snapshot(1),
    snapshot(1, true),
    snapshot(3),
  ]);
});

test('[AC-08] la microtarea conserva la excepción original del observador', async () => {
  const { client } = fixture();
  const resource = client.resource(async () => 1);
  const cause = new Error('observer');
  const tasks: VoidFunction[] = [];
  vi.stubGlobal('reportError', undefined);
  vi.stubGlobal('queueMicrotask', (fn: VoidFunction) => tasks.push(fn));
  resource.subscribe(({ data }) => {
    if (data) throw cause;
  });
  assert.equal(await resource.execute(), 1);
  assert.equal(tasks.length, 1);
  assert.throws(tasks[0]!, (error) => error === cause);
});

test('[009 AC-03] restaura los globales de observadores', () => {
  assert.equal(globalThis.reportError, originalReportError);
  assert.equal(globalThis.queueMicrotask, originalQueue);
});
