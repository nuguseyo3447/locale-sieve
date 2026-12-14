// Run this in another JS runtime after generating the fixture with the CLI.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const fixture = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const { text, precision, categories } of fixture.cases) {
  fixture.locales.forEach((locale, i) => {
    const pr = new Intl.PluralRules(locale, {
      type: fixture.type,
      minimumFractionDigits: precision,
      maximumFractionDigits: precision,
    });
    assert.equal(pr.select(Number(text)), categories[i], locale + ' for ' + text);
  });
}
console.log(fixture.cases.length + ' cases matched in ' + fixture.locales.length + ' locales.');
