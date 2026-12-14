#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { inspect, snapshot } from './index.js';

const usage =
  'Usage: section-relay snapshot SOURCE.md TRANSLATION.md\n       section-relay check SOURCE.md TRANSLATION.md [REVIEW.json] [--json]';
function read(path) {
  return new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
}
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { help: { type: 'boolean', short: 'h' }, json: { type: 'boolean' } },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  const [command, source, target, baseline] = positionals;
  if (
    !target ||
    positionals.length > 4 ||
    !['snapshot', 'check'].includes(command) ||
    (command === 'snapshot' && (baseline || values.json))
  )
    throw new Error(usage);
  const a = read(source),
    b = read(target);
  if (command === 'snapshot') {
    console.log(JSON.stringify(await snapshot(a, b), null, 2));
    return;
  }
  const { mode, pending, sections } = await inspect(
    a,
    b,
    baseline === undefined ? undefined : JSON.parse(read(baseline)),
  );
  if (values.json) console.log(JSON.stringify({ mode, pending, sections }, null, 2));
  else {
    console.log(mode + ' · ' + pending + ' of ' + sections.length + ' sections need attention');
    for (const item of sections)
      if (!['clean', 'paired'].includes(item.status)) {
        console.log(
          '  ' +
            item.status +
            '  ' +
            item.id +
            '  source:' +
            (item.sourceLine ?? '-') +
            '  translation:' +
            (item.targetLine ?? '-'),
        );
      }
  }
  if (pending) process.exitCode = 1;
}
main().catch((e) => {
  console.error('section-relay: ' + e.message);
  process.exitCode = 2;
});
