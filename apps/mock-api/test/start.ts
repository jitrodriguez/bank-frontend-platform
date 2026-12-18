import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { TestContext } from 'vitest';
import { createMockServer } from '../src/server.ts';

export async function start(t: TestContext) {
  const server = createMockServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.onTestFinished(async () => {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const url = 'http://127.0.0.1:' + address.port + '/api/';
  return async <T = unknown>(
    path: string,
    status = 200,
    body?: unknown,
  ): Promise<T> => {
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
    assert.match(
      response.headers.get('content-type') ?? '',
      /^application\/json/,
    );
    const data: unknown = await response.json();
    if (status >= 400) {
      assert.ok(
        data && typeof data === 'object' && 'code' in data && 'message' in data,
      );
      assert.deepEqual(Object.keys(data).sort(), ['code', 'message']);
      assert.ok(typeof data.message === 'string' && data.message.length);
      assert.ok(typeof data.code === 'string' && data.code.length);
    }
    if (status === 201) {
      assert.ok(data && typeof data === 'object' && 'id' in data);
      assert.equal(
        response.headers.get('location'),
        '/api/movements/' + data.id,
      );
    }
    return data as T;
  };
}
