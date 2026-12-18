import assert from 'node:assert/strict';
import process from 'node:process';
import { withApi } from './with-api.mjs';

// The parent verifies that a real assertion failure survives teardown.
let resource, states;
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
