import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import process from 'node:process';
import { test } from 'vitest';
import { fileURLToPath } from 'node:url';
import {
  isHttpClientError,
  type ResourceHttpClient,
  type Resource,
} from '@bank/http-client';
import { withApi } from './with-api.ts';

const credit = {
  accountId: 'acc-1',
  type: 'credit',
  amountCents: 15000,
  concept: 'Crédito de prueba',
};
type Account = { id: string; balanceCents: number; currency: string };
type Movement = typeof credit & { id: string; currency: string };
function account(accounts: Account[], id: string) {
  const found = accounts.find((item) => item.id === id);
  assert.ok(found);
  return found;
}
function movements(client: ResourceHttpClient) {
  return {
    list: client.resource((query = '') =>
      client.get<Movement[]>('/movements' + query),
    ),
    register: client.resource((body: typeof credit) =>
      client.post<Movement>('/movements', body),
    ),
  };
}

async function expectFailure<A, T>(
  resource: Resource<[A], T>,
  arg: A,
  status: number,
  code: string,
) {
  await assert.rejects(resource.execute(arg), (error) => {
    assert.ok(isHttpClientError(error));
    assert.equal(error.type, 'HTTP');
    assert.equal(error.status, status);
    assert.ok(
      error.data && typeof error.data === 'object' && 'code' in error.data,
    );
    assert.equal(error.data.code, code);
    assert.equal(resource.getState().error, error);
    assert.equal(resource.getState().loading, false);
    return true;
  });
}

test('[005 AC-01] cada servidor comienza con datos independientes', async () => {
  await withApi(async ({ client }) => {
    await client.post('/movements', credit);
    assert.equal(
      (await client.get<Account>('/accounts/acc-1')).balanceCents,
      140000,
    );
  });
  await withApi(async ({ client }) => {
    assert.equal(
      (await client.get<Account>('/accounts/acc-1')).balanceCents,
      125000,
    );
  });
});

test('[005 AC-01] una aserción fallida libera puerto y suscripciones', async () => {
  const child = spawnSync(
    process.execPath,
    [
      '--experimental-strip-types',
      fileURLToPath(import.meta.resolve('./failing-case.ts')),
    ],
    { encoding: 'utf8', timeout: 10000 },
  );
  assert.ifError(child.error);
  assert.equal(child.status, 1, child.stderr);
  assert.match(child.stderr, /AssertionError.*intentional teardown check/);
  const port = Number(child.stdout);
  assert.ok(port > 0);
  const probe = createServer().listen(port, '127.0.0.1');
  await once(probe, 'listening');
  await new Promise((resolve) => probe.close(resolve));
});

test('[005 AC-02] listado, detalle y sustitución por una lista vacía', () =>
  withApi(async ({ client }) => {
    const accounts = client.resource((query = '') =>
      client.get<Account[]>('/accounts' + query),
    );
    const direct = await client.get<Account[]>('/accounts');
    assert.deepEqual(await accounts.execute(), direct);
    const first = await client.get<Account>('/accounts/acc-1');
    assert.deepEqual(first, account(direct, 'acc-1'));
    assert.equal(first.balanceCents, 125000);
    assert.equal(first.currency, 'PEN');
    await accounts.execute('?empty=true');
    assert.deepEqual(accounts.getState(), {
      data: [],
      loading: false,
      error: undefined,
    });
  }));

test('[005 AC-03] un crédito modifica solo la cuenta indicada', () =>
  withApi(async ({ client }) => {
    const { list, register } = movements(client);
    const accounts = await client.get<Account[]>('/accounts');
    const before = await list.execute();
    const created = await register.execute(credit);
    assert.ok(created.id);
    assert.deepEqual(created, { ...created, ...credit, currency: 'PEN' });
    assert.deepEqual(await client.get('/movements/' + created.id), created);
    const after = await list.execute();
    assert.equal(after.length, before.length + 1);
    assert.deepEqual(
      after.filter((item) => item.id === created.id),
      [created],
    );
    const balances = await client.get<Account[]>('/accounts');
    assert.equal(account(accounts, 'acc-1').balanceCents, 125000);
    assert.equal(account(balances, 'acc-1').balanceCents, 140000);
    assert.deepEqual(account(balances, 'acc-2'), account(accounts, 'acc-2'));
  }));

test('[005 AC-04] tras un 500 se reintenta solo el refresco', () =>
  withApi(async ({ client, requests }) => {
    const { list, register } = movements(client);
    const before = await list.execute();
    const created = await register.execute(credit);
    await expectFailure(list, '?error=true', 500, 'SIMULATED_ERROR');
    assert.equal(list.getState().data, before);
    assert.deepEqual(register.getState(), {
      data: created,
      loading: false,
      error: undefined,
    });
    const after = await list.execute();
    assert.deepEqual(list.getState(), {
      data: after,
      loading: false,
      error: undefined,
    });
    assert.deepEqual(
      after.filter((item) => item.id === created.id),
      [created],
    );
    assert.deepEqual(
      requests.map(({ method, url }) => method + ' ' + url),
      [
        'GET /api/movements',
        'POST /api/movements',
        'GET /api/movements?error=true',
        'GET /api/movements',
      ],
    );
    assert.equal(
      (await client.get<Account>('/accounts/acc-1')).balanceCents,
      140000,
    );
  }));

test('[005 AC-05] un importe inválido deja intactas las dos colecciones', () =>
  withApi(async ({ client }) => {
    const { list, register } = movements(client);
    const before = await list.execute();
    const accounts = await client.get<Account[]>('/accounts');
    await expectFailure(
      register,
      { ...credit, amountCents: 0 },
      400,
      'INVALID_AMOUNT',
    );
    assert.deepEqual(await list.execute(), before);
    assert.deepEqual(await client.get<Account[]>('/accounts'), accounts);
  }));

test('[005 AC-06] el siguiente detalle limpia el error 404 al iniciar', () =>
  withApi(async ({ client, observe }) => {
    const detail = client.resource((id: string) =>
      client.get<Account>('/accounts/' + id),
    );
    const states = observe(detail);
    await expectFailure(detail, 'inexistente', 404, 'ACCOUNT_NOT_FOUND');
    assert.equal(states.at(-1)?.error, detail.getState().error);
    const retry = detail.execute('acc-1');
    assert.deepEqual(states.at(-1), {
      loading: true,
      data: undefined,
      error: undefined,
    });
    const data = await retry;
    assert.equal(data.id, 'acc-1');
    assert.deepEqual(states.at(-1), { loading: false, data, error: undefined });
  }));
