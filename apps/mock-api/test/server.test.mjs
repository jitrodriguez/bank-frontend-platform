import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createMockServer } from '../src/server.ts';

async function start(t) {
  const server = createMockServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/';
  return async (path, status = 200, body) => {
    const response = await globalThis.fetch(
      url + path,
      body === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: typeof body === 'string' ? body : JSON.stringify(body),
          },
    );
    assert.equal(response.status, status, path);
    assert.match(response.headers.get('content-type'), /^application\/json/);
    const data = await response.json();
    if (status >= 400) {
      assert.deepEqual(Object.keys(data).sort(), ['code', 'message']);
      assert.ok(typeof data.message === 'string' && data.message.length);
      assert.ok(typeof data.code === 'string' && data.code.length);
    }
    if (status === 201)
      assert.equal(
        response.headers.get('location'),
        '/api/movements/' + data.id,
      );
    return data;
  };
}

const input = {
  accountId: 'acc-1',
  type: 'debit',
  concept: '  Café  ',
  amountCents: 550,
};

test('listas y detalles coinciden', async (t) => {
  const request = await start(t);
  const accounts = await request('accounts');
  assert.deepEqual(
    accounts.map((a) => a.currency),
    ['PEN', 'USD'],
  );
  for (const account of accounts) {
    assert.deepEqual(await request('accounts/' + account.id), account);
  }
  const movements = await request('movements');
  assert.ok(movements.length);
  for (const movement of movements) {
    assert.deepEqual(await request('movements/' + movement.id), movement);
  }
  for (const path of ['unknown', 'accounts/missing', 'movements/missing'])
    await request(path, 404);
});

test('alta, lectura y saldo en ambas monedas', async (t) => {
  const request = await start(t);
  for (const [accountId, type, delta] of [
    ['acc-1', 'debit', -550],
    ['acc-2', 'credit', 550],
  ]) {
    const before = await request('accounts/' + accountId);
    const created = await request('movements', 201, {
      ...input,
      accountId,
      type,
    });
    assert.equal(typeof created.id, 'string');
    assert.ok(created.id);
    assert.deepEqual(created, {
      ...input,
      accountId,
      type,
      concept: 'Café',
      currency: before.currency,
      id: created.id,
      createdAt: new Date(created.createdAt).toISOString(),
    });
    assert.deepEqual(await request('movements/' + created.id), created);
    assert.deepEqual((await request('movements'))[0], created);
    assert.equal(
      (await request('accounts/' + accountId)).balanceCents,
      before.balanceCents + delta,
    );
  }
});

test('entradas inválidas no modifican datos', async (t) => {
  const request = await start(t);
  const accounts = await request('accounts');
  const movements = await request('movements');
  for (const body of ['{', null, [], {}]) await request('movements', 400, body);
  for (const patch of [
    { accountId: ' ' },
    { accountId: 1 },
    { type: 'other' },
    { concept: ' ' },
    { concept: 1 },
    ...[0, -1, 1.5, '12', 2 ** 53, null].map((amountCents) => ({
      amountCents,
    })),
  ])
    await request('movements', 400, { ...input, ...patch });
  await request('movements', 404, { ...input, accountId: 'missing' });
  assert.deepEqual(await request('accounts'), accounts);
  assert.deepEqual(await request('movements'), movements);
});

test('simulaciones por solicitud sin efectos persistentes', async (t) => {
  const request = await start(t);
  const accounts = await request('accounts');
  const movements = await request('movements');
  const startTime = performance.now();
  assert.deepEqual(await request('accounts?delay=40&empty=true'), []);
  assert.ok(performance.now() - startTime >= 35);
  assert.deepEqual(await request('movements?empty=true'), []);
  await request('accounts?delay=-1', 400);
  await request('accounts/acc-1?error=true', 500);
  await request('movements?error=true', 500, input);
  assert.deepEqual(await request('accounts'), accounts);
  assert.deepEqual(await request('movements'), movements);
});
