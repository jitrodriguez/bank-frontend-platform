import assert from 'node:assert/strict';
import { getEventListeners, once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createHttpClient, isHttpClientError } from '@bank/http-client';

const { Response, AbortController, AbortSignal, ReadableStream } = globalThis;
const client = (fetch, options = {}) =>
  createHttpClient({ baseURL: '/api', fetch, ...options });
const matches = (type) => (error) => {
  assert.ok(error instanceof Error);
  assert.ok(isHttpClientError(error));
  assert.equal(error.type, type);
  assert.ok(error.message);
  return true;
};
const pending = () => new Promise(() => {});
function clock(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  return t.mock.timers;
}
function interrupted(status, cause) {
  return new Response(
    new ReadableStream({
      start(stream) {
        stream.error(cause);
      },
    }),
    { status },
  );
}

test('[AC-01] identifica las siete categorías y descarta errores ajenos', async (t) => {
  const timer = clock(t);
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
  timer.tick(1);
  await result;
  for (const value of [
    null,
    new Error(),
    { type: 'HTTP', status: 422, message: 'HTTP 422' },
  ])
    assert.equal(isHttpClientError(value), false);
});

test('[AC-02] rechaza configuración inválida antes del envío', (t) => {
  const send = t.mock.fn();
  for (const options of [
    { headers: { 'X Invalid': 'x' } },
    ...[0, -1, 1.5, NaN, Infinity, 2147483648].map((timeout) => ({ timeout })),
  ]) {
    assert.throws(() => client(send, options), matches('CONFIG'));
  }
  assert.throws(() => createHttpClient({ fetch: send }), matches('CONFIG'));
  assert.throws(() => client(42), matches('CONFIG'));
  for (const timeout of [1, 2147483647]) client(send, { timeout });
  assert.equal(send.mock.callCount(), 0);
});

test('[AC-03] mantiene TypeError para destinos prohibidos', async (t) => {
  const send = t.mock.fn();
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
  assert.equal(send.mock.callCount(), 0);
});

test('[AC-04] aísla fallos de preparación del POST', async (t) => {
  const send = t.mock.fn(async () => Response.json(true));
  const api = client(send);
  const circular = {};
  circular.self = circular;
  for (const [body, options] of [
    [circular],
    [() => {}],
    [{}, { headers: { 'X Invalid': 'x' } }],
    [{}, { timeout: -1 }],
  ]) {
    await assert.rejects(api.post('/movements', body, options), (error) => {
      assert.ok(error.cause instanceof Error);
      return matches('VALIDATION')(error);
    });
  }
  assert.equal(send.mock.callCount(), 0);
  assert.equal(await api.post('/movements', { amount: 150 }), true);
});

test('[AC-05] conserva datos de negocio sin exponerlos en el mensaje ni en consola', async (t) => {
  const logs = ['log', 'info', 'warn', 'error', 'debug'].map((key) =>
    t.mock.method(globalThis.console, key, () => {}),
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
      assert.equal(error.status, 422);
      assert.deepEqual(error.data, data);
      assert.equal(error.message, 'HTTP 422');
      return matches('HTTP')(error);
    },
  );
  for (const log of logs) assert.equal(log.mock.callCount(), 0);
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
        assert.ok(error.cause instanceof SyntaxError);
        return matches('PARSE')(error);
      },
    );
  }
});

test('[AC-08] conserva respuestas sin contenido y valores JSON falsos', async (t) => {
  for (const status of [204, 205]) {
    const response = new Response(null, { status });
    const read = t.mock.method(response, 'text');
    assert.equal(await client(async () => response).get('a'), undefined);
    assert.equal(read.mock.callCount(), 0);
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
      assert.equal(error.cause, cause);
      assert.ok(!('status' in error));
      return matches('NETWORK')(error);
    });
  }
});

test('[AC-10] conserva las señales originales y cancela de forma aislada', async (t) => {
  const controller = new AbortController();
  const third = new AbortController();
  const send = t.mock.fn(async (_, init) =>
    init.signal === third.signal ? Response.json(3) : pending(),
  );
  const api = client(send);
  const first = api.get('a', { signal: AbortSignal.abort('first') });
  const second = api.get('b', { signal: controller.signal });
  const last = api.get('c', { signal: third.signal });
  controller.abort('second');
  for (const [promise, reason] of [
    [first, 'first'],
    [second, 'second'],
  ]) {
    await assert.rejects(promise, (error) => {
      assert.equal(error.cause, reason);
      return matches('ABORT')(error);
    });
  }
  assert.equal(await last, 3);
  assert.equal(send.mock.callCount(), 2);
  assert.equal(send.mock.calls[0].arguments[1].signal, controller.signal);
  assert.equal(send.mock.calls[1].arguments[1].signal, third.signal);
});

test('[AC-11] no impone un plazo por defecto', async (t) => {
  const timer = clock(t);
  const response = Promise.withResolvers();
  const result = client(() => response.promise).get('a');
  timer.tick(10000);
  timer.tick(2000);
  response.resolve(Response.json(12));
  assert.equal(await result, 12);
});

test('[AC-12] prioriza el plazo local sin alterar el global', async (t) => {
  const timer = clock(t);
  const response = Promise.withResolvers();
  const signals = [];
  const api = client(
    (url, { signal }) => {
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
  timer.tick(4999);
  assert.equal(signals[0].aborted, false);
  timer.tick(1);
  await first;
  assert.equal(signals[0].aborted, true);
  timer.tick(2000);
  response.resolve(Response.json(2));
  assert.equal(await second, 2);
  const third = assert.rejects(api.get('c'), matches('TIMEOUT'));
  timer.tick(9999);
  assert.equal(signals[2].aborted, false);
  timer.tick(1);
  await third;
  assert.equal(signals[2].aborted, true);
  assert.equal(signals[1].aborted, false);
});

test('[AC-13] gana el primer evento durante la lectura, incluso con 503', async (t) => {
  const timer = clock(t);
  for (const status of [200, 503]) {
    for (const at of [900, 1100]) {
      const controller = new AbortController();
      const headers = Promise.withResolvers();
      const body = Promise.withResolvers();
      const reading = Promise.withResolvers();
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
      timer.tick(100);
      headers.resolve(response);
      await reading.promise;
      timer.tick(at - 100);
      controller.abort();
      await result;
      assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
      body.reject(new Error('late'));
      timer.tick(1000);
    }
  }
});

test('[AC-13] elimina escuchas y temporizadores al finalizar', async (t) => {
  const timer = clock(t);
  for (const status of [200, 503]) {
    const external = new AbortController();
    let internal;
    const api = client(async (_, { signal }) => {
      internal = signal;
      return Response.json(true, { status });
    });
    const result = api.get('a', { signal: external.signal, timeout: 1000 });
    if (status === 200) assert.equal(await result, true);
    else await assert.rejects(result, matches('HTTP'));
    assert.equal(getEventListeners(external.signal, 'abort').length, 0);
    external.abort();
    timer.tick(2000);
    assert.equal(internal.aborted, false);
  }
});

test('[AC-14] realiza un único intento por método y fallo', async (t) => {
  const timer = clock(t);
  for (const method of ['get', 'post', 'put', 'delete']) {
    for (const [type, transport] of [
      ['HTTP', async () => new Response('', { status: 503 })],
      [
        'NETWORK',
        async () => {
          throw new Error();
        },
      ],
      ['TIMEOUT', pending],
    ]) {
      const send = t.mock.fn(transport);
      const api = client(send, { timeout: 1000 });
      const args =
        method === 'post' || method === 'put' ? [{ amount: 150 }] : [];
      const result = assert.rejects(
        api[method]('movements', ...args),
        matches(type),
      );
      if (type === 'TIMEOUT') timer.tick(1000);
      await result;
      timer.tick(1000);
      assert.equal(send.mock.callCount(), 1);
    }
  }
});

async function serve(t, handler) {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

test(
  '[AC-13] cierra una respuesta HTTP en curso al cancelar',
  { timeout: 5000 },
  async (t) => {
    const reading = Promise.withResolvers();
    const closed = Promise.withResolvers();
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
  const methods = [];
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
