import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, onTestFinished } from 'vitest';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createClient } from '@libsql/client';
import { initialize, persistent } from '../src/turso.ts';
import { createMockServer } from '../src/server.ts';

async function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'demo-sql-'));
  const db = createClient({ url: 'file:' + join(dir, 'demo.db') });
  onTestFinished(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await initialize(db);
  let now = 100000;
  async function start() {
    const server = createMockServer(persistent(db, 'test', () => now)).listen(
      0,
      '127.0.0.1',
    );
    await once(server, 'listening');
    onTestFinished(() => {
      server.close();
    });
    const address = server.address();
    assert(address && typeof address !== 'string');
    const url = 'http://127.0.0.1:' + address.port + '/api/';
    return {
      get: async (path: string) => (await globalThis.fetch(url + path)).json(),
      post: (ip = '192.0.2.1') =>
        globalThis.fetch(url + 'movements', {
          method: 'POST',
          headers: {
            'x-vercel-forwarded-for': ip,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            type: 'debit',
            accountId: 'acc-1',
            concept: 'Prueba',
            amountCents: 550,
          }),
        }),
    };
  }
  return {
    db,
    a: await start(),
    b: await start(),
    advance: (ms: number) => {
      now += ms;
    },
  };
}
test('AC-03/07/09 · dos instancias, inicialización idempotente y reinicio manual', async () => {
  const { a, b, db } = await fixture();
  assert.equal((await a.post()).status, 201);
  await initialize(db);
  assert.equal((await b.get('accounts/acc-1')).balanceCents, 124450);
  assert.equal((await b.get('movements')).length, 3);
  await initialize(db, true);
  assert.equal((await a.get('accounts/acc-1')).balanceCents, 125000);
  assert.equal((await a.get('movements')).length, 2);
});
test('AC-04 · revierte alta y cuota si falla el saldo', async () => {
  const { a, db } = await fixture();
  await db.execute(
    "CREATE TRIGGER stop BEFORE UPDATE ON accounts BEGIN SELECT RAISE(ABORT,'test'); END",
  );
  assert.equal((await a.post()).status, 503);
  assert.equal((await a.get('movements')).length, 2);
  assert.equal((await a.get('accounts/acc-1')).balanceCents, 125000);
  assert.equal((await db.execute('SELECT * FROM quota')).rows.length, 0);
});
test('AC-08 · diez altas en ventana móvil y cuota independiente', async () => {
  const { a, b, advance } = await fixture();
  for (let i = 0; i < 10; i++) assert.equal((await a.post()).status, 201);
  advance(59999);
  assert.equal((await b.post()).status, 429);
  assert.equal((await b.get('accounts/acc-1')).balanceCents, 119500);
  assert.equal((await b.post('192.0.2.2')).status, 201);
  advance(1);
  assert.equal((await b.post()).status, 201);
});
