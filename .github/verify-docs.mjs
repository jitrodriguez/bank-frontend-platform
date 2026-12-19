import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { URL, fileURLToPath } from 'node:url';
import process from 'node:process';

const root = fileURLToPath(new URL('../', import.meta.url));
const installed = resolve('node_modules/@bank/http-client');

function checkLinks(base, file) {
  const markdown = readFileSync(resolve(base, file), 'utf8');
  const prose = markdown.replace(/^```[^\n]*\n[\s\S]*?^```$/gm, '');
  for (const [, link] of prose.matchAll(/\]\(([^)]+)\)/g)) {
    if (/^https?:\/\//.test(link)) continue;
    const [path, fragment] = decodeURIComponent(link).split('#');
    const target = resolve(base, dirname(file), path || file.split('/').at(-1));
    if (
      relative(base, target).startsWith('..') ||
      !statSync(target, { throwIfNoEntry: false })
    )
      throw new Error(`${file}: destino inválido ${link}`);
    if (!fragment) continue;
    // The guides use simple, unique ATX headings for local anchors.
    const headings = readFileSync(target, 'utf8').matchAll(/^#+ (.+)$/gm);
    const ids = Array.from(headings, ([, title]) =>
      title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}_ -]/gu, '')
        .replaceAll(' ', '-'),
    );
    if (!ids.includes(fragment))
      throw new Error(`${file}: ancla inválida ${link}`);
  }
  return markdown;
}

checkLinks(root, 'README.md');
checkLinks(installed, 'CHANGELOG.md');
const readme = checkLinks(installed, 'README.md');
const lines = readme.split(/\r?\n/);
for (const name of ['accounts', 'credit', 'items', 'diagnose', 'movements']) {
  const marker = '<!-- example:' + name + ' -->';
  const index = lines.indexOf(marker);
  if (index < 0 || index !== lines.lastIndexOf(marker))
    throw new Error(name + ': marcador ausente o duplicado');
  let start = index + 1;
  while (lines[start]?.trim() === '') start++;
  const end = lines.indexOf('```', start + 1);
  const code = lines.slice(start + 1, end).join('\n');
  if (
    lines[start] !== '```ts' ||
    end < 0 ||
    !code.trim() ||
    /^```|^<!-- example:/m.test(code)
  )
    throw new Error(name + ': bloque TypeScript incompleto');
  writeFileSync(resolve(process.cwd(), name + '.ts'), code + '\n');
}
