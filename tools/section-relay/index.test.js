import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapshot, inspect } from './index.js';
import { readFileSync } from 'node:fs';
const sample = (name) => readFileSync(new URL('./examples/' + name + '.md', import.meta.url), 'utf8');
const source = sample('en'),
  target = sample('ko');
const entry = (id, body) => '<!-- relay:' + id + ' -->\n' + body + '\n';
const statuses = (report) => report.sections.map((s) => s.status);
test('flags the precise stale paragraph and a changed example', async () => {
  const file = await snapshot(source, target);
  const report = await inspect(sample('changed'), target, file);
  assert.deepEqual(statuses(report), ['source-edited', 'code-drift', 'clean']);
  assert.equal(report.pending, 2);
  assert.equal(report.sections[1].targetLine, 5);
  assert.equal(report.baseline, null);
  assert.ok(!JSON.stringify(file).includes('Getting started'));
});
test('structure checks make no claim of translation freshness', async () => {
  const report = await inspect(source, target);
  assert.equal(report.mode, 'structure');
  assert.deepEqual(statuses(report), ['paired', 'paired', 'paired']);
});
test('reordering translated sections and line endings are harmless', async () => {
  const a = entry('a', 'Hi'),
    b = entry('b', 'OK');
  const r = await snapshot(a + b, b + a);
  assert.equal((await inspect((b + a).replaceAll('\n', '\r\n'), a + b, r)).pending, 0);
});
test('source, translation, and dual edits remain distinguishable', async () => {
  const a = entry('a', 'A'),
    b = entry('a', 'B');
  const r = await snapshot(a, a);
  assert.deepEqual(statuses(await inspect(a, b, r)), ['translation-edited']);
  assert.deepEqual(statuses(await inspect(b, b, r)), ['both-edited']);
});
test('deleted, added, missing and orphaned ids', async () => {
  const same = entry('same', 'X'),
    fresh = entry('new', 'Y');
  const r = await snapshot(same, same);
  const diff = await inspect(fresh + entry('missing', 'A'), fresh + entry('other', 'B'), r);
  assert.deepEqual(statuses(diff), ['added', 'missing', 'orphan', 'deleted']);
  await assert.rejects(snapshot(same, fresh), /Resolve/);
});
test('backticks and tildes protect markers and short closing fences', async () => {
  for (const symbol of ['`', '~']) {
    const text = entry(
      'a',
      symbol.repeat(4) + 'md\n' + entry('inside', symbol.repeat(3)) + symbol.repeat(4),
    );
    assert.equal((await inspect(text, text)).sections.length, 1);
  }
});
test('duplicate IDs, empty sections, preambles and broken fences fail', async () => {
  for (const x of [
    '',
    'intro\n' + source,
    source + entry('run', 'X'),
    entry('x', ' '),
    entry('y', '~~~sh'),
    '<!-- relay:bad id -->\nHi',
  ]) {
    await assert.rejects(snapshot(x, target), /Source/);
  }
});
test('malformed snapshots never turn into structure checks', async () => {
  for (const file of [null, {}, { version: 1, sections: {} }, { version: 1, sections: { z: {} } }]) {
    await assert.rejects(inspect(source, target, file), /Invalid review/);
  }
});
test('valid ids may match inherited property names', async () => {
  const a = entry('constructor', 'Same');
  const b = JSON.parse(JSON.stringify(await snapshot(a, a)));
  assert.equal((await inspect(a, a, b)).pending, 0);
});
