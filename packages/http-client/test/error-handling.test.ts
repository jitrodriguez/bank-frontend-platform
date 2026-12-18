import assert from 'node:assert/strict';
import { getEventListeners, once } from 'node:events';
import { createServer, type RequestListener } from 'node:http';
import { test, vi, afterEach, type TestContext } from 'vitest';
import { createHttpClient, isHttpClientError } from '@bank/http-client';

afterEach(() => {
  vi.useRealTimers();
});
const { Response, AbortController, AbortSignal, ReadableStream } = globalThis;
const client = (
  fetch: typeof globalThis.fetch,
  options: { headers?: HeadersInit; timeout?: number } = {},
) => createHttpClient({ baseURL: '/api', fetch, ...options });
const matches = (type: string) => (error: unknown) => {
  assert.ok(error instanceof Error);
  assert.ok(isHttpClientError(error));
  assert.equal(error.type, type);
  assert.ok(error.message);
  return true;
};
const pending = () => new Promise<Response>(() => {});
function clock() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  return vi;
}
function interrupted(status: number, cause: unknown) {
  return new Response(
    new ReadableStream({
      start(stream) {
        stream.error(cause);
      },
    }),
    { status },
  );
}

test('[AC-01] identifica las siete categorías y descarta errores ajenos', async () => {
  const timer = clock();
  // @ts-expect-error Falta la URL obligatoria.
  assert.throws(() => createHttpClient({}), matches('CONFIG'));
  const api = client(pending);
  await assert.rejects(api.get('//example.org'), matches('VALIDATION'));
  await assert.rejects(
    api.get('a', { signal: AbortSignal.abort() }),
    matches('ABORT'),
  );
  await assert.rejects(
    client(async () => {
      throw new Error();
    }).get('a'),
    matches('NETWORK'),
  );
  await assert.rejects(
    client(async () => new Response('', { status: 500 })).get('a'),
    matches('HTTP'),
  );
  await assert.rejects(
    client(async () => new Response('')).get('a'),
    matches('PARSE'),
  );
  const result = assert.rejects(
    api.get('a', { timeout: 1 }),
    matches('TIMEOUT'),
  );
  timer.advanceTimersByTime(1);
  await result;
  for (const value of [
    null,
    new Error(),
    { type: 'HTTP', status: 422, message: 'HTTP 422' },
  ])
    assert.equal(isHttpClientError(value), false);
});

test('[AC-02] rechaza configuración inválida antes del envío', () => {
  const send = vi.fn<typeof fetch>();
  for (const options of [
    { headers: { 'X Invalid': 'x' } },
    ...[0, -1, 1.5, NaN, Infinity, 2147483648].map((timeout) => ({ timeout })),
  ]) {
    assert.throws(() => client(send, options), matches('CONFIG'));
  }
  // @ts-expect-error Probar consumidores JavaScript sin baseURL.
  assert.throws(() => createHttpClient({ fetch: send }), matches('CONFIG'));
  // @ts-expect-error Transporte inválido en ejecución.
  assert.throws(() => client(42), matches('CONFIG'));
  for (const timeout of [1, 2147483647]) client(send, { timeout });
  assert.equal(send.mock.calls.length, 0);
});

test('[AC-03] mantiene TypeError para destinos prohibidos', async () => {
  const send = vi.fn<typeof fetch>();
  for (const path of [
    'https://example.org',
    '//example.org',
    '/\\example.org',
  ]) {
    await assert.rejects(client(send).get(path), (error) => {
      assert.ok(error instanceof TypeError);
      return matches('VALIDATION')(error);
    });
  }
  assert.equal(send.mock.calls.length, 0);
});

test('[AC-04] aísla fallos de preparación del POST', async () => {
  const send = vi.fn(async () => Response.json(true));
  const api = client(send);
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  for (const [body, options] of [
    [circular],
    [() => {}],
    [{}, { headers: { 'X Invalid': 'x' } }],
    [{}, { timeout: -1 }],
  ] as const) {
    await assert.rejects(api.post('/movements', body, options), (error) => {
      assert.ok(error instanceof Error);
      assert.ok(error.cause instanceof Error);
      return matches('VALIDATION')(error);
    });
  }
  assert.equal(send.mock.calls.length, 0);
  assert.equal(await api.post('/movements', { amount: 150 }), true);
});

test('[AC-05] conserva datos de negocio sin exponerlos en el mensaje ni en consola', async () => {
  const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((key) =>
    vi.spyOn(globalThis.console, key).mockImplementation(() => {}),
  );
  const data = { code: 'INSUFFICIENT_FUNDS', message: 'Saldo insuficiente' };
  const api = client(async () => Response.json(data, { status: 422 }));
  await assert.rejects(
    api.post(
      '/movements?ref=demo123',
      { amount: 150 },
      { headers: { Authorization: 'Bearer ficticio' } },
    ),
    (error) => {
      assert.ok(isHttpClientError(error) && error.type === 'HTTP');
      assert.equal(error.status, 422);
      assert.deepEqual(error.data, data);
      assert.equal(error.message, 'HTTP 422');
      return matches('HTTP')(error);
    },
  );
  for (const log of logs) assert.equal(log.mock.calls.length, 0);
});

test('[AC-06] conserva el estado 503 sin JSON utilizable', async () => {
  const cause = new Error('interrupted');
  const broken = interrupted(503, cause);
  for (const response of [
    new Response('', { status: 503 }),
    new Response('<html>', { status: 503 }),
    broken,
  ]) {
    await assert.rejects(client(async () => response).get('a'), (error) => {
      assert.ok(isHttpClientError(error) && error.type === 'HTTP');
      assert.equal(error.status, 503);
      assert.equal(error.data, undefined);
      if (response === broken) assert.equal(error.cause, cause);
      return matches('HTTP')(error);
    });
  }
});

test('[AC-07] identifica JSON inválido tras una lectura completa', async () => {
  for (const body of ['', '   ', '{"id":']) {
    await assert.rejects(
      client(async () => new Response(body)).get('a'),
      (error) => {
        assert.ok(error instanceof Error);
        assert.ok(error.cause instanceof SyntaxError);
        return matches('PARSE')(error);
      },
    );
  }
});

test('[AC-08] conserva respuestas sin contenido y valores JSON falsos', async () => {
  for (const status of [204, 205]) {
    const response = new Response(null, { status });
    const read = vi.spyOn(response, 'text');
    assert.equal(await client(async () => response).get('a'), undefined);
    assert.equal(read.mock.calls.length, 0);
  }
  for (const value of [null, false, 0])
    assert.equal(
      await client(async () => Response.json(value)).get('a'),
      value,
    );
});

test('[AC-09] distingue interrupción de transporte de fallo de análisis', async () => {
  const cause = new SyntaxError('interrupted');
  for (const send of [
    async () => {
      throw cause;
    },
    async () => interrupted(200, cause),
  ]) {
    await assert.rejects(client(send).get('a'), (error) => {
      assert.ok(error instanceof Error);
      assert.equal(error.cause, cause);
      assert.ok(!('status' in error));
      return matches('NETWORK')(error);
    });
  }
});

test('[AC-10] conserva las señales originales y cancela de forma aislada', async () => {
  const controller = new AbortController();
  const third = new AbortController();
  const send = vi.fn<typeof fetch>(async (_, init) =>
    init?.signal === third.signal ? Response.json(3) : pending(),
  );
  const api = client(send);
  const first = api.get('a', { signal: AbortSignal.abort('first') });
  const second = api.get('b', { signal: controller.signal });
  const last = api.get('c', { signal: third.signal });
  controller.abort('second');
  for (const [promise, reason] of [
    [first, 'first'],
    [second, 'second'],
  ] as const) {
    await assert.rejects(promise, (error) => {
      assert.ok(error instanceof Error);
      assert.equal(error.cause, reason);
      return matches('ABORT')(error);
    });
  }
  assert.equal(await last, 3);
  assert.equal(send.mock.calls.length, 2);
  assert.equal(send.mock.calls[0]?.[1]?.signal, controller.signal);
  assert.equal(send.mock.calls[1]?.[1]?.signal, third.signal);
});

test('[AC-11] no impone un plazo por defecto', async () => {
  const timer = clock();
  const response = Promise.withResolvers<Response>();
  const result = client(() => response.promise).get('a');
  timer.advanceTimersByTime(10000);
  timer.advanceTimersByTime(2000);
  response.resolve(Response.json(12));
  assert.equal(await result, 12);
});

test('[AC-12] prioriza el plazo local sin alterar el global', async () => {
  const timer = clock();
  const response = Promise.withResolvers<Response>();
  const signals: AbortSignal[] = [];
  const api = client(
    (url, init) => {
      const signal = init?.signal;
      assert.ok(signal);
      signals.push(signal);
      return url === '/api/b' ? response.promise : pending();
    },
    { timeout: 10000 },
  );
  const first = assert.rejects(
    api.get('a', { timeout: 5000 }),
    matches('TIMEOUT'),
  );
  const second = api.get('b');
  timer.advanceTimersByTime(4999);
  assert.equal(signals[0]?.aborted, false);
  timer.advanceTimersByTime(1);
  await first;
  assert.equal(signals[0]?.aborted, true);
  timer.advanceTimersByTime(2000);
  response.resolve(Response.json(2));
  assert.equal(await second, 2);
  const third = assert.rejects(api.get('c'), matches('TIMEOUT'));
  timer.advanceTimersByTime(9999);
  assert.equal(signals[2]?.aborted, false);
  timer.advanceTimersByTime(1);
  await third;
  assert.equal(signals[2]?.aborted, true);
  assert.equal(signals[1]?.aborted, false);
});

test('[AC-13] gana el primer evento durante la lectura, incluso con 503', async () => {
  const timer = clock();
  for (const status of [200, 503]) {
    for (const at of [900, 1100]) {
      const controller = new AbortController();
      const headers = Promise.withResolvers<Response>();
      const body = Promise.withResolvers<string>();
      const reading = Promise.withResolvers<void>();
      const response = new Response(null, { status });
      response.text = () => {
        reading.resolve();
        return body.promise;
      };
      const result = assert.rejects(
        client(() => headers.promise).get('a', {
          signal: controller.signal,
          timeout: 1000,
        }),
        matches(at === 900 ? 'ABORT' : 'TIMEOUT'),
      );
      timer.advanceTimersByTime(100);
      headers.resolve(response);
      await reading.promise;
      timer.advanceTimersByTime(at - 100);
      controller.abort();
      await result;
      assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
      body.reject(new Error('late'));
      timer.advanceTimersByTime(1000);
    }
  }
});

test('[AC-13] elimina escuchas y temporizadores al finalizar', async () => {
  const timer = clock();
  for (const status of [200, 503]) {
    const external = new AbortController();
    let internal: AbortSignal | null | undefined;
    const api = client(async (_, init) => {
      internal = init?.signal;
      return Response.json(true, { status });
    });
    const result = api.get('a', { signal: external.signal, timeout: 1000 });
    if (status === 200) assert.equal(await result, true);
    else await assert.rejects(result, matches('HTTP'));
    assert.equal(getEventListeners(external.signal, 'abort').length, 0);
    external.abort();
    timer.advanceTimersByTime(2000);
    assert.equal(internal?.aborted, false);
  }
});

test('[AC-14] realiza un único intento por método y fallo', async () => {
  const timer = clock();
  for (const method of ['get', 'post', 'put', 'delete'] as const) {
    for (const [type, transport] of [
      ['HTTP', async () => new Response('', { status: 503 })],
      [
        'NETWORK',
        async () => {
          throw new Error();
        },
      ],
      ['TIMEOUT', pending],
    ] as const) {
      const send = vi.fn(transport);
      const api = client(send, { timeout: 1000 });

      const result = assert.rejects(
        method === 'post' || method === 'put'
          ? api[method]('movements', { amount: 150 })
          : api[method]('movements'),
        matches(type),
      );
      if (type === 'TIMEOUT') timer.advanceTimersByTime(1000);
      await result;
      timer.advanceTimersByTime(1000);
      assert.equal(send.mock.calls.length, 1);
    }
  }
});

async function serve(t: TestContext, handler: RequestListener) {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  t.onTestFinished(async () => {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return 'http://127.0.0.1:' + address.port;
}

test(
  '[AC-13] cierra una respuesta HTTP en curso al cancelar',
  { timeout: 5000 },
  async (t) => {
    const reading = Promise.withResolvers<void>();
    const closed = Promise.withResolvers<void>();
    const baseURL = await serve(t, (_, res) => {
      res.once('close', () => closed.resolve());
      res.write('{"id":');
    });
    const controller = new AbortController();
    const api = createHttpClient({
      baseURL,
      fetch: async (...args) => {
        const response = await globalThis.fetch(...args);
        const read = response.text.bind(response);
        response.text = () => {
          const body = read();
          reading.resolve();
          return body;
        };
        return response;
      },
    });
    const result = assert.rejects(
      api.get('a', { signal: controller.signal }),
      matches('ABORT'),
    );
    await reading.promise;
    controller.abort();
    await result;
    await closed.promise;
  },
);

test('[AC-14] el servidor recibe un solo POST fallido', async (t) => {
  const methods: (string | undefined)[] = [];
  const baseURL = await serve(t, (req, res) => {
    methods.push(req.method);
    res.writeHead(503).end();
  });
  await assert.rejects(
    createHttpClient({ baseURL }).post('movements', { amount: 150 }),
    matches('HTTP'),
  );
  assert.deepEqual(methods, ['POST']);
});

test('[AC-01] descarta un valor externo que falla durante la inspección', () => {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  assert.equal(isHttpClientError(proxy), false);
});

test('[009 AC-03] comienza con reloj real y sin espías de consola', () => {
  assert.equal(vi.isFakeTimers(), false);
  assert.equal(vi.isMockFunction(globalThis.console.error), false);
});
