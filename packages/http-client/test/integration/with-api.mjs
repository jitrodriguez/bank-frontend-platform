import { once } from 'node:events';
import { createHttpClient } from '@bank/http-client';
import { createMockServer } from '../../../../apps/mock-api/src/server.ts';

export async function withApi(run) {
  const server = createMockServer();
  const requests = [];
  const subscriptions = [];
  server.on('request', ({ method, url }) => requests.push({ method, url }));

  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address();
    const client = createHttpClient({
      baseURL: `http://127.0.0.1:${port}/api`,
    });
    function observe(resource) {
      const states = [];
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
