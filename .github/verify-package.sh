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
import { createHttpClient } from '@bank/http-client';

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
TS
"$tsc" --strict --module nodenext --target es2022 index.ts
node index.js
