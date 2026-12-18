import assert from 'node:assert/strict';
import type {
  Resource,
  ResourceHttpClient,
  ResourceState,
} from '@bank/http-client';
import { once } from 'node:events';
import { createHttpClient } from '@bank/http-client';
import { createMockServer } from '../../../../apps/mock-api/src/server.ts';

type Context = {
  client: ResourceHttpClient;
  requests: { method: string | undefined; url: string | undefined }[];
  port: number;
  observe<A extends unknown[], T>(resource: Resource<A, T>): ResourceState<T>[];
};

export async function withApi(run: (context: Context) => Promise<void>) {
  const server = createMockServer();
  const requests: Context['requests'] = [];
  const subscriptions: (() => void)[] = [];
  server.on('request', ({ method, url }) => requests.push({ method, url }));

  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const { port } = address;
    const client = createHttpClient({
      baseURL: `http://127.0.0.1:${port}/api`,
    });
    function observe<A extends unknown[], T>(resource: Resource<A, T>) {
      const states: ResourceState<T>[] = [];
      subscriptions.push(resource.subscribe((state) => states.push(state)));
      return states;
    }
    await run({ client, requests, observe, port });
  } finally {
    for (const stop of subscriptions) stop();
    if (server.listening) {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    }
  }
}
