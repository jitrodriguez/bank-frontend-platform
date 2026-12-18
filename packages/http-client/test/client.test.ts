import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test, vi } from 'vitest';
import { createHttpClient } from '@bank/http-client';

const { Response, AbortSignal } = globalThis;

test('[AC-01, AC-03] preserva la ruta base y los parámetros sin compartir encabezados entre peticiones', async () => {
  const api = createHttpClient({
    baseURL: '/api/',
    headers: { 'X-Channel': 'web', Accept: 'application/json' },
    fetch: async (url, init) =>
      Response.json({
        url,
        headers: Object.fromEntries(new Headers(init?.headers)),
      }),
  });
  const first = await api.get('/accounts?page=2', {
    headers: { 'x-channel': 'mobile' },
  });
  assert.deepEqual(first, {
    url: '/api/accounts?page=2',
    headers: { 'x-channel': 'mobile', accept: 'application/json' },
  });
  const second = await api.get<{
    url: string;
    headers: Record<string, string>;
  }>('accounts');
  assert.equal(second.url, '/api/accounts');
  assert.equal(second.headers['x-channel'], 'web');
});

test('[AC-02] rechaza endpoints externos antes de enviar los encabezados', async () => {
  const transport = vi.fn<typeof fetch>();
  const api = createHttpClient({
    baseURL: '/',
    headers: { 'X-Channel': 'web' },
    fetch: transport,
  });
  for (const url of [
    'https://example.org',
    '//example.org',
    '/\\example.org',
  ]) {
    await assert.rejects(api.get(url), TypeError);
    assert.equal(transport.mock.calls.length, 0);
  }
});

test('[AC-04] respeta Content-Type explícito, valores falsy y la señal recibida', async () => {
  const signal = AbortSignal.timeout(5000);
  const api = createHttpClient({
    baseURL: '/api',
    fetch: async (_, init) => {
      assert.equal(
        new Headers(init?.headers).get('Content-Type'),
        'application/merge-patch+json',
      );
      assert.equal(init?.body, 'false');
      assert.equal(init?.signal, signal);
      return new Response(null, { status: 205 });
    },
  });
  assert.equal(
    await api.put('flag', false, {
      headers: { 'content-type': 'application/merge-patch+json' },
      signal,
    }),
    undefined,
  );
});

test('[AC-06] un POST fallido se rechaza sin reintentos', async () => {
  let attempts = 0;
  const api = createHttpClient({
    baseURL: '/api',
    fetch: async () => {
      attempts++;
      return Response.json({ message: 'unavailable' }, { status: 503 });
    },
  });
  await assert.rejects(api.post('movements', {}), /503/);
  assert.equal(attempts, 1);
});

test('[AC-05] integra GET, POST, PUT y DELETE con un servidor HTTP', async (t) => {
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    if (req.method === 'DELETE' && req.url === '/api/items/1') {
      res.writeHead(204).end();
      return;
    }
    res.writeHead(req.method === 'POST' ? 201 : 200, {
      'Content-Type': 'application/json',
    });
    res.end(
      JSON.stringify({
        method: req.method,
        url: req.url,
        body: raw,
        contentType: req.headers['content-type'],
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.onTestFinished(async () => {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const api = createHttpClient({
    baseURL: `http://127.0.0.1:${address.port}/api`,
  });
  assert.deepEqual(await api.get('items'), {
    method: 'GET',
    url: '/api/items',
    body: '',
  });
  const body = { amount: 150 };
  for (const [method, path] of [
    ['post', 'items'],
    ['put', 'items/1'],
  ] as const) {
    assert.deepEqual(await api[method](path, body), {
      method: method.toUpperCase(),
      url: '/api/' + path,
      body: JSON.stringify(body),
      contentType: 'application/json',
    });
  }
  assert.equal(await api.delete('items/1'), undefined);
});
