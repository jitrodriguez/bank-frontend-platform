import { createHttpClient } from '@bank/http-client';
import process from 'node:process';
Reflect.deleteProperty(globalThis, 'reportError');
const r = createHttpClient({ baseURL: '/api' }).resource(async () => 1);
process.once('uncaughtException', (e) => globalThis.console.log(e.message));
r.subscribe((s) => {
  if (s.data) throw new Error('observer');
});
globalThis.console.log(await r.execute());
