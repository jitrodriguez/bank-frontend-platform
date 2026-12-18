import type { Resource, ResourceState } from '@bank/http-client';
import assert from 'node:assert/strict';
import process from 'node:process';
import { withApi } from './with-api.ts';

// The parent verifies that a real assertion failure survives teardown.
let resource: Resource<[], unknown> | undefined,
  states: ResourceState<unknown>[] | undefined;
try {
  await withApi(async ({ client, observe, port }) => {
    process.stdout.write(String(port));
    resource = client.resource(() => client.get('/accounts'));
    states = observe(resource);
    await resource.execute();
    assert.fail('intentional teardown check');
  });
} finally {
  if (resource && states) {
    const before = states.length;
    await assert.rejects(resource.execute(), { type: 'NETWORK' });
    assert.equal(states.length, before);
  }
}
