#!/bin/sh
set -eu
name=${1:?accounts, movements o shell}
case "$name" in
accounts|movements) app=mfe-$name ;;
shell) app=shell ;;
*) exit 1 ;;
esac
source_dir=$(cd "${2:-.}/apps/$app" && pwd)
mkdir -p .demo-build
out=$(mktemp -d "$PWD/.demo-build/$name-XXXXXX")
export VITE_API_BASE_URL=${VITE_API_BASE_URL:-https://bank-demo-api.vercel.app/api}
(cd "$source_dir" && node_modules/.bin/vite build --configLoader runner --outDir "$out" >&2)
cd "$out"
if [ "$name" = shell ]; then
 printf '{"accounts":"%s/remoteEntry.js","movements":"%s/remoteEntry.js"}\n' "${ACCOUNTS_URL:-https://bank-demo-accounts.vercel.app}" "${MOVEMENTS_URL:-https://bank-demo-movements.vercel.app}" > remotes.json
else
 test -f remoteEntry.js
fi
cat > vercel.json <<'JSON'
{
 "headers":[
 {"source":"/(.*)","headers":[{"key":"Access-Control-Allow-Origin","value":"*"},{"key":"X-Robots-Tag","value":"noindex"}]},
 {"source":"/remoteEntry.js","headers":[{"key":"Cache-Control","value":"no-cache"}]}
 ],
 "rewrites":[{"source":"/cuentas/:path*","destination":"/index.html"},{"source":"/movimientos/:path*","destination":"/index.html"}]
}
JSON
node --input-type=module <<'JS'
import {readFileSync,writeFileSync} from 'node:fs'
const html=readFileSync('index.html','utf8')
const banner='<div style="padding:9px 16px;background:#fff2d7;color:#442e00;text-align:center;font:14px/1.45 system-ui"><strong>Demo pública independiente · Sin operaciones reales.</strong> Los registros son visibles para todos. Usa solo datos ficticios.</div>'
writeFileSync('index.html',html.replace('<body>','<body>'+banner))
JS
echo "$out"
