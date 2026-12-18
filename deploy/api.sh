#!/bin/sh
set -eu
mkdir -p '.demo-build/api/api/[resource]'
apps/mock-api/node_modules/.bin/esbuild apps/mock-api/src/production.ts --banner:js='import {createRequire} from "node:module";const require=createRequire(import.meta.url);' --bundle --format=esm --platform=node --target=node22 --outfile='.demo-build/api/api/[resource].mjs'
cp '.demo-build/api/api/[resource].mjs' '.demo-build/api/api/[resource]/[id].mjs'
printf '%s\n' '{"regions":["gru1"]}' > .demo-build/api/vercel.json
