#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { migrate } from './index.js';

const usage = 'Usage: locale-ferry [--draft] [--check] OLD.json NEW.json TRANSLATION.json';
function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      draft: { type: 'boolean' },
      check: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(
      usage +
        '\nDefault output includes the draft, decisions and unused translations. --check exits 1 on any change.',
    );
    return;
  }
  if (positionals.length !== 3) throw new Error(usage);
  const texts = positionals.map((file) =>
    new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(file)),
  );
  const report = migrate(...texts);
  console.log(JSON.stringify(values.draft ? report.draft : report, null, 2));
  if (values.check && (report.actions.length || report.retired.length)) process.exitCode = 1;
}
try {
  main();
} catch (e) {
  console.error('locale-ferry: ' + e.message);
  process.exitCode = 2;
}
