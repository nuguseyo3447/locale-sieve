import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const path = (file) => fileURLToPath(new URL('../' + file, import.meta.url));
const read = (file) => readFileSync(path(file), 'utf8').replaceAll('\r\n', '\n');
const examples = ['en', 'ko'].map((name) => read('examples/' + name + '.json').trimEnd());
const parts = {
  '<!-- VERSION -->': JSON.parse(read('package.json')).version,
  '/* STYLES */': read('web/style.css'),
  '/* CORE */': read('src/core.js').replace(/^export /gm, ''),
  '/* SAMPLES */': 'const samples = ' + JSON.stringify(examples).replaceAll('<', '\\u003c') + ';',
  '/* APP */': read('web/app.js'),
};
let html = read('web/index.html');
for (const [marker, code] of Object.entries(parts)) {
  assert(html.includes(marker), 'Missing marker ' + marker);
  html = html.replace(marker, () => code);
}
if (process.argv.includes('--check')) {
  assert(html === read('locale-sieve.html'), 'Run npm run build to refresh locale-sieve.html');
} else {
  writeFileSync(path('locale-sieve.html'), html);
}
