import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { start } from './start.ts';
type Account = { id: string; currency: string; balanceCents: number };
type Movement = { id: string; createdAt: string };
const input = {
  accountId: 'acc-1',
  type: 'debit',
  concept: '  Café  ',
  amountCents: 550,
};

test('listas y detalles coinciden', async (t) => {
  const request = await start(t);
  const accounts = await request<Account[]>('accounts');
  assert.deepEqual(
    accounts.map((a) => a.currency),
    ['PEN', 'USD'],
  );
  for (const account of accounts) {
    assert.deepEqual(await request('accounts/' + account.id), account);
  }
  const movements = await request<Movement[]>('movements');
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
  ] as const) {
    const before = await request<Account>('accounts/' + accountId);
    const created = await request<Movement>('movements', 201, {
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
    assert.deepEqual((await request<Movement[]>('movements'))[0], created);
    assert.equal(
      (await request<Account>('accounts/' + accountId)).balanceCents,
      before.balanceCents + delta,
    );
  }
});

test('entradas inválidas no modifican datos', async (t) => {
  const request = await start(t);
  const accounts = await request<Account[]>('accounts');
  const movements = await request<Movement[]>('movements');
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
  assert.deepEqual(await request<Account[]>('accounts'), accounts);
  assert.deepEqual(await request<Movement[]>('movements'), movements);
});

test('simulaciones por solicitud sin efectos persistentes', async (t) => {
  const request = await start(t);
  const accounts = await request<Account[]>('accounts');
  const movements = await request<Movement[]>('movements');
  const startTime = performance.now();
  assert.deepEqual(await request('accounts?delay=40&empty=true'), []);
  assert.ok(performance.now() - startTime >= 35);
  assert.deepEqual(await request('movements?empty=true'), []);
  await request('accounts?delay=-1', 400);
  await request('accounts/acc-1?error=true', 500);
  await request('movements?error=true', 500, input);
  assert.deepEqual(await request<Account[]>('accounts'), accounts);
  assert.deepEqual(await request<Movement[]>('movements'), movements);
});
