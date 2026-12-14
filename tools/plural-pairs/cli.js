#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { generate, defaultNumbers } from './index.js';

const usage =
  'Usage: plural-pairs [--ordinal] [--integers | --numbers 0,1,1.0,2] [--table] LOCALE LOCALE [...]';
function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      ordinal: { type: 'boolean' },
      integers: { type: 'boolean' },
      numbers: { type: 'string' },
      table: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(usage + '\nJSON is the default. Use --table for tab-separated output.');
    return;
  }
  if (values.integers && values.numbers !== undefined) throw new Error(usage);
  const data = generate(positionals, {
    type: values.ordinal ? 'ordinal' : 'cardinal',
    numbers:
      values.numbers === undefined
        ? defaultNumbers(values.integers)
        : values.numbers.split(',').map((x) => x.trim()),
  });
  if (!values.table) console.log(JSON.stringify(data, null, 2));
  else {
    console.log(['input', ...data.locales].join('\t'));
    for (const row of data.cases) console.log([row.text, ...row.categories].join('\t'));
    for (const [locale, missing] of Object.entries(data.unseen))
      if (missing.length) console.error(locale + ' unobserved: ' + missing.join(', '));
  }
}
try {
  main();
} catch (e) {
  console.error('plural-pairs: ' + e.message);
  process.exitCode = 2;
}
