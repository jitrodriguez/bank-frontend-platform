import { once } from 'node:events';
import { test as base } from '@playwright/test';
import { createMockServer } from '../../mock-api/src/server.ts';

export { expect, type Page } from '@playwright/test';

// Ambos consumidores apuntan al puerto 3001. Cada prueba recibe datos nuevos.
export const test = base.extend({
  page: async ({ page }, use) => {
    const server = createMockServer();
    server.listen(3001, '127.0.0.1');
    await once(server, 'listening');
    try {
      await use(page);
    } finally {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    }
  },
});
