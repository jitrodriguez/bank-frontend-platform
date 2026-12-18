#!/usr/bin/env bash
set -euo pipefail

# Preserve the documented local command. Supplying an archive never repacks it.
if [[ $# == 0 ]]; then
  exec python3 -B .github/http_package.py
fi
archive=${1:?Expected an absolute path to a verified tarball}
[[ "$archive" = /* && -f "$archive" && $# == 1 ]]
consumer=$(mktemp -d "${RUNNER_TEMP:?}/consumer.XXXXXX")
# Run the pinned compiler outside the workspace, without hoisted project types.
cp -RL node_modules/typescript "$consumer/compiler"
tsc="$consumer/compiler/bin/tsc"
# Resolve imports from the tarball only, outside the workspace.
cd "$consumer"
printf '%s\n' '{"private":true,"type":"module"}' > package.json
npm install --ignore-scripts --no-audit --no-fund "$archive"
npm ls --all
npm ls --all --json > installed.json
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as api from '@bank/http-client';
assert.deepEqual(Object.keys(api).sort(), ['createHttpClient', 'isHttpClientError']);
const entry = fileURLToPath(import.meta.resolve('@bank/http-client'));
assert.equal(realpathSync(entry), process.cwd() + '/node_modules/@bank/http-client/dist/index.js');
console.log(entry);
JS
node --input-type=module <<'JS'
import {readFileSync} from 'node:fs';
function verify({dependencies = {}}) {
  for (const [name, dependency] of Object.entries(dependencies)) {
    if (name === 'vitest' || name.startsWith('@vitest/')) {
      throw new Error('Unexpected runtime dependency: ' + name);
    }
    verify(dependency);
  }
}
verify(JSON.parse(readFileSync('installed.json', 'utf8')));
JS
# Compile the example shipped in the installed README, without a workspace import.
awk '/^<!-- example:movements -->/ { example=1; next }
     example && /^```ts$/ { code=1; next }
     code && /^```$/ { exit }
     code { print }' node_modules/@bank/http-client/README.md > movements.ts
cat > index.ts <<'TS'
import { createHttpClient, isHttpClientError, type HttpClientError } from '@bank/http-client';

const api = createHttpClient({
  baseURL: '/api',
  fetch: async () => Response.json({ id: 'a1' }),
});
// AC-07: resolve the public API from the installed package.
const account = await api.get<{ id: string }>('accounts/a1');
if (account.id !== 'a1') throw new Error('Unexpected account');

// AC-08: check both calls at compile time without sending a POST.
function verifyPostBody() {
  type Movement = { amount: number };
  api.post<void, Movement>('movements', { amount: 150 });
  // @ts-expect-error A string is not a valid amount.
  api.post<void, Movement>('movements', { amount: '150' });
}
// 002 AC-01: exercise the installed declarations and runtime together.
function verifyError(value: unknown) {
  if (!isHttpClientError(value)) throw new Error('Unrecognized rejection');
  const error: HttpClientError = value;
  const message: string = error.message;
  if (error.type !== 'HTTP') {
    // @ts-expect-error Only HTTP failures carry a status.
    void error.status;
    throw new Error('Expected HTTP failure');
  }
  const status: number = error.status;
  // @ts-expect-error The consumer must narrow unknown error data.
  const unchecked = () => error.data.code;
  if (status !== 422 || !message || !error.data || typeof error.data !== 'object'
      || !('code' in error.data) || error.data.code !== 'INSUFFICIENT_FUNDS') {
    throw new Error('Unexpected HTTP failure');
  }
}
const failing = createHttpClient({
  baseURL: '/api',
  timeout: 10000,
  fetch: async () => Response.json({ code: 'INSUFFICIENT_FUNDS' }, { status: 422 }),
});
await failing.get('accounts', { timeout: 5000 }).then(
  () => { throw new Error('Expected rejection'); },
  verifyError,
);

// 003 AC-10: check the README example against the installed declarations.
import { movementView, type Movement, type NewMovement } from './movements.js';
import type { HttpClient, Resource, ResourceState } from '@bank/http-client';

const legacy: HttpClient = {
  get: api.get, post: api.post, put: api.put, delete: api.delete,
};
await legacy.get('accounts');
const body: NewMovement = {
  accountId: 'acc-1', type: 'credit', amountCents: 15000, concept: 'Depósito en efectivo',
};
const created = { ...body, id: 'm1', createdAt: '2026-01-01T00:00:00Z' };
const methods: string[] = [];
const movementsApi = createHttpClient({
  baseURL: '/api',
  fetch: async (url, init) => {
    if (url !== '/api/movements') throw new Error('Wrong route');
    methods.push(init?.method ?? '');
    if (init?.method === 'POST') {
      if (init.body !== JSON.stringify(body)) throw new Error('Wrong body');
      return Response.json(created, {status: 201});
    }
    if (methods.length === 3) return new Response(null, {status: 503});
    return Response.json(methods.length === 1 ? [] : [created]);
  },
});
let renders = 0;
let savingWithList = false;
const view = movementView(movementsApi, (state, saving) => {
  renders++;
  if (saving && state.data?.length === 0) savingWithList = true;
});
function checkTypes() {
  const list: Resource<[signal?: AbortSignal], Movement[]> = view.list;
  const result: Promise<Movement[]> = list.execute(new AbortController().signal);
  const write: Promise<Movement> = view.register.execute(body);
  const read: ResourceState<Movement[]> = view.list.getState();
  view.register.subscribe(s => {
    const movement: Movement | undefined = s.data;
    // @ts-expect-error A single movement is not a list.
    const wrong: Movement[] = s.data!;
  });
  // @ts-expect-error The list does not accept a movement body.
  view.list.execute(body);
  // @ts-expect-error The registration needs a body.
  view.register.execute();
  // @ts-expect-error Snapshots are read-only.
  read.loading = true;
  const noArgs = api.resource(() => api.get<Movement[]>('/movements'));
  // @ts-expect-error A zero-argument operation cannot take a body.
  noArgs.execute(body);
}

await view.list.execute();
const saved = await view.save(body);
const listState = view.list.getState();
if (!savingWithList || saved.refreshed || saved.created.id !== created.id ||
    view.register.getState().data !== saved.created ||
    listState.error?.type !== 'HTTP' || listState.error.status !== 503 ||
    listState.data?.length !== 0) throw new Error('Lost confirmed movement or list');
view.dispose();
const before = renders;
const refreshed = await view.list.execute();
if (refreshed[0]?.id !== created.id || renders !== before ||
    methods.join() !== 'GET,POST,GET,GET') throw new Error('Unexpected refresh');
TS
if [[ -n "${HTTP_REFERENCE:-}" ]]; then
  mkdir reference
  echo '{"private":true,"type":"module"}' > reference/package.json
  (cd reference && npm install --ignore-scripts --no-audit --no-fund "$HTTP_REFERENCE")
  echo "export * from '@bank/http-client';" > reference/api.ts
  cat > compatibility.ts <<'TS'
import type * as A from '@bank/http-client';
import type * as B from './reference/api.js';
type Current = [typeof A, A.HttpClientConfig, A.RequestOptions, A.HttpClient,
  A.ResourceHttpClient, A.HttpClientError, A.Resource<[number], string>, A.ResourceState<string>];
type Previous = [typeof B, B.HttpClientConfig, B.RequestOptions, B.HttpClient,
  B.ResourceHttpClient, B.HttpClientError, B.Resource<[number], string>, B.ResourceState<string>];
declare const current: Current;
declare const previous: Previous;
const forward: Current = previous;
const backward: Previous = current;
TS
  diff -ru reference/node_modules/@bank/http-client/dist node_modules/@bank/http-client/dist
fi
"$tsc" --version
"$tsc" --strict --module esnext --moduleResolution bundler --target es2022 --noEmit ./*.ts
"$tsc" --strict --module nodenext --target es2022 ./*.ts
node index.js
