import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const file = (name) => fileURLToPath(new URL('../' + name, import.meta.url));
const read = (name) => readFileSync(file(name), 'utf8').replaceAll('\r\n', '\n');
function generate(name, text) {
  if (process.argv.includes('--check'))
    assert(read(name) === text, 'Out of date: ' + name + '. Run npm run build.');
  else writeFileSync(file(name), text);
}
const tools = [
  ['locale-ferry', 'Locale Ferry', ['old.json', 'new.json', 'ko.json']],
  ['plural-pairs', 'Plural Pairs', []],
  ['section-relay', 'Section Relay', ['changed.md', 'ko.md', 'review.json']],
];
// The standalone Locale Ferry package includes the same parser and placeholder
// checks as Locale Sieve. Verify that the two copies never diverge.
generate('tools/locale-ferry/sieve.js', read('src/core.js'));
for (const [name, title, examples] of tools) {
  const dir = 'tools/' + name + '/';
  const samples = examples.map((path) => read(dir + 'examples/' + path).trimEnd());
  const settings = { name, title, samples };
  const engine =
    (name === 'locale-ferry' ? read(dir + 'sieve.js') + '\n' : '') + read(dir + 'index.js');
  const parts = {
    '@@NAME@@': name,
    '@@TITLE@@': title,
    '/* CSS */': read('tools/web/style.css'),
    '/* SETTINGS */': 'const settings = ' + JSON.stringify(settings).replaceAll('<', '\\u003c') + ';',
    '/* ENGINE */': engine
      .replace(/^export /gm, '')
      .replace(/^import .* from '\.\/sieve\.js';\s*$/m, ''),
    '/* APP */': read('tools/web/app.js'),
  };
  let html = read('tools/web/index.html');
  for (const [key, code] of Object.entries(parts)) {
    assert(html.includes(key), key);
    html = html.replaceAll(key, () => code);
  }
  generate(dir + 'app.html', html);
}
