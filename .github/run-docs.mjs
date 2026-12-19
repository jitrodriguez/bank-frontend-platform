import assert from 'node:assert/strict';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createMockServer } from '../apps/mock-api/src/server.ts';

// Load the compiled consumer modules from the isolated installation.
async function example(name, check) {
  try {
    const module = await import(pathToFileURL(resolve(name + '.js')).href);
    await check(module);
  } catch (cause) {
    throw new Error('README example: ' + name, { cause });
  }
}

const server = createMockServer();
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  await example('accounts', async ({ readAccounts }) => {
    const { accounts, detail } = await readAccounts(base);
    assert.equal(detail.id, 'acc-1');
    assert.deepEqual(
      detail,
      accounts.find((a) => a.id === 'acc-1'),
    );
  });
  await example('credit', async ({ credit }) => {
    const saved = await credit(base);
    assert.ok(saved.id);
    assert.equal(saved.accountId, 'acc-1');
    assert.equal(saved.amountCents, 1000);
    assert.equal(saved.type, 'credit');
  });
  await example('items', async ({ editItems }) => {
    const { requests, updated, removed } = await editItems();
    assert.deepEqual(
      requests.map((r) => [r.method, r.url, r.headers.get('X-Channel')]),
      [
        ['PUT', 'https://example.invalid/api/items/1', 'demo'],
        ['DELETE', 'https://example.invalid/api/items/1', 'web'],
      ],
    );
    assert.deepEqual(await requests[0].json(), { name: 'Prueba' });
    assert.equal(requests[1].body, null);
    assert.equal(updated, undefined);
    assert.equal(removed, undefined);
  });
  await example('diagnose', async ({ diagnose }) => {
    assert.equal(await diagnose(base), 'HTTP 404 ACCOUNT_NOT_FOUND');
    assert.equal(await diagnose(base, globalThis.AbortSignal.abort()), 'ABORT');
    assert.equal(
      await diagnose(base, undefined, () => new Promise(() => {}), 5),
      'TIMEOUT',
    );
  });
} finally {
  if (server.listening) {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
}
