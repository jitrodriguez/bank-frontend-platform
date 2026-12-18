#!/usr/bin/env bash
set -euo pipefail

package_dir="${RUNNER_TEMP:?}/http-package"
consumer=$(mktemp -d "$RUNNER_TEMP/consumer.XXXXXX")
tsc="$PWD/node_modules/.bin/tsc"
mkdir -p "$package_dir"
pnpm --filter @bank/http-client pack --pack-destination "$package_dir"

# Resolve imports from the tarball only, outside the workspace.
cd "$consumer"
printf '%s\n' '{"private":true,"type":"module"}' > package.json
npm install --ignore-scripts --no-audit --no-fund "$package_dir"/*.tgz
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
TS
"$tsc" --strict --module nodenext --target es2022 index.ts
node index.js
