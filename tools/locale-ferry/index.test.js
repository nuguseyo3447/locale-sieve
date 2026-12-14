import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from './index.js';
import { readFileSync } from 'node:fs';
const run = (...inputs) => migrate(...inputs.map((x) => JSON.stringify(x)));
test('nested moves, reviews and obsolete translations', () => {
  const r = migrate(
    ...['old', 'new', 'ko'].map((n) =>
      readFileSync(new URL('./examples/' + n + '.json', import.meta.url), 'utf8'),
    ),
  );
  assert.deepEqual(r.counts, { kept: 0, moved: 2, review: 3, retired: 4 });
  assert.equal(r.draft.checkout.submit, '{total} 결제');
  assert.equal(r.actions[2].reason, 'source-changed');
  assert.equal(r.actions[3].reason, 'ambiguous');
  assert.equal(r.actions[4].reason, 'new');
  assert.equal(r.retired[0].translation, '프로필');
});
test('unchanged strings can be repeated', () => {
  const x = { a: 'OK', b: 'OK' },
    y = { a: '승인', b: '확인' };
  assert.deepEqual(run(x, x, y).draft, y);
});
test('one-to-many and many-to-one never trigger an automatic move', () => {
  assert.equal(run({ a: 'A' }, { b: 'A', c: 'A' }, { a: '하나' }).counts.moved, 0);
  assert.equal(run({ a: 'A', b: 'A' }, { c: 'A' }, { a: '하나', b: '둘' }).counts.moved, 0);
});
test('an untracked translation at the destination is retained separately', () => {
  const r = run({ a: 'A' }, { b: 'A' }, { a: '하나', b: '둘' });
  assert.equal(r.actions[0].reason, 'occupied-destination');
  assert.equal(r.retired.length, 2);
});
test('changed source and reused key need review even on exact text match elsewhere', () => {
  const r = run({ a: 'A' }, { a: 'B', b: 'A' }, { a: '하나' });
  assert.equal(r.counts.review, 2);
  assert.equal(r.actions[1].reason, 'source-key-reused');
});
test('does not move broken placeholders or missing values', () => {
  const r = run(
    { a: 'Hi {{user}}', b: 'Bye', c: 'OK' },
    { x: 'Hi {{user}}', y: 'Bye', z: 'OK' },
    { a: '안녕 {{id}}', b: ' ' },
  );
  assert.deepEqual(
    r.actions.map((a) => a.reason),
    ['invalid-translation', 'invalid-translation', 'untranslated'],
  );
});
test('literal dots, slash, tilde, empty objects and prototype names', () => {
  const r = migrate('{"a.b":"Hi"}', '{"__proto__":{"a/b~":"Hi"},"empty":{}}', '{"a.b":"안녕"}');
  assert.equal(r.actions[0].path, '/__proto__/a~1b~0');
  assert.equal(JSON.stringify(r.draft), '{"__proto__":{"a/b~":"안녕"},"empty":{}}');
});
test('rejects non-string leaves and duplicate keys', () => {
  for (const value of [false, null, 1, []])
    assert.throws(() => run({ x: value }, {}, {}), /expected string/);
  assert.throws(() => migrate('{}', '{"x":"a","x":"b"}', '{}'), /new source: Duplicate/);
});
test('all original translations occur exactly once across a migration and archive', () => {
  for (let n = 1; n <= 80; n++) {
    const source = {},
      next = {},
      locale = {};
    for (let i = 0; i < n; i++) {
      source[i] = 'Text ' + i;
      locale[i] = '값 ' + i;
      if (i % 4 !== 0) next[(i % 2 ? 'moved' : '') + i] = i % 7 === 0 ? 'Edited' : source[i];
    }
    const r = run(source, next, locale);
    assert.deepEqual(
      [...Object.values(r.draft).filter(Boolean), ...r.retired.map((x) => x.translation)].sort(),
      Object.values(locale).sort(),
    );
  }
});
