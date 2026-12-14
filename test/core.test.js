import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CatalogError, compare, parseCatalog } from '../src/core.js';

const sample = (name) =>
  readFileSync(new URL('../examples/' + name + '.json', import.meta.url), 'utf8');
const check = (a, b, syntax) => compare(JSON.stringify({ x: a }), JSON.stringify({ x: b }), { syntax });

test('example finds four issues and links both sides correctly', () => {
  assert.deepEqual(compare(sample('en'), sample('ko')), {
    passed: 3,
    issues: [
      {
        code: 'placeholder',
        path: '/checkout/welcome',
        sourceLine: 3,
        targetLine: 3,
        missing: ['{{name}}'],
        extra: ['{{user}}'],
      },
      { code: 'missing', path: '/checkout/shipping', sourceLine: 5, targetLine: null },
      { code: 'empty', path: '/checkout/total', sourceLine: 6, targetLine: 5 },
      { code: 'extra', path: '/checkout/coupon', sourceLine: null, targetLine: 7 },
    ],
  });
});

test('corrected example passes', () => {
  assert.deepEqual(compare(sample('en'), sample('ko.fixed')), { passed: 6, issues: [] });
});

test('empty objects have no checked leaves', () => {
  assert.deepEqual(compare('{}', '{}'), { passed: 0, issues: [] });
});

test('missing subtrees and type changes emit one issue each', () => {
  const { issues } = check({ a: { b: 'A' }, c: { d: 0 } }, { c: ['d'], e: 2 });
  assert.deepEqual(
    issues.map((i) => [i.path, i.code]),
    [
      ['/x/a', 'missing'],
      ['/x/c', 'type'],
      ['/x/e', 'extra'],
    ],
  );
  assert.equal(issues[1].expected, 'object');
  assert.equal(issues[1].actual, 'array');
});

test('arrays compare by index, primitive metadata by type', () => {
  const { passed, issues } = check([false, 1, null, { a: 'yes' }, 'X'], [true, 2, 0, { a: '예' }]);
  assert.equal(passed, 3);
  assert.deepEqual(
    issues.map((i) => i.path),
    ['/x/2', '/x/4'],
  );
  assert.equal(issues[0].expected, 'null');
});

test('RFC 6901 paths are distinct for tricky keys', () => {
  const source = '{"a/b":{"~x":"1"},"a.b":2,"":3,".":4,"한글":5}';
  assert.deepEqual(
    compare(source, '{"a/b":{}}').issues.map((i) => i.path),
    ['/a~1b/~0x', '/a.b', '/', '/.', '/한글'],
  );
});

test('inherited names count only when present in the input', () => {
  const input = '{"__proto__":"a","constructor":"b","toString":2}';
  assert.equal(compare(input, '{}').issues.length, 3);
  assert.equal(compare(input, input).passed, 3);
});

test('never counts an intentionally blank source as an empty translation', () => {
  assert.equal(check(' ', '').passed, 1);
  assert.equal(check('OK', ' \t\n ').issues[0].code, 'empty');
  assert.equal(check('{name}', '').issues.length, 1);
});

test('reordered and repeated placeholders with Unicode names compare as sets', () => {
  const a = 'Hi {{ 이름 }}, ${amount} {0}';
  const b = '{0} {{이름}}! ${amount} {{ 이름 }}';
  assert.equal(check(a, b).passed, 1);
});

test('formatters do not change names, raw interpolation is distinct', () => {
  assert.equal(check('{{ price, currency }}', '{{price}}').passed, 1);
  assert.deepEqual(check('{{- html}}', '{{html}}').issues[0].missing, ['{{- html}}']);
});

test('placeholder styles preserve boundaries and can be configured', () => {
  const a = '{{user.name}} ${cost} {id}';
  for (const [syntax, expected] of [
    ['double', '{{user.name}}'],
    ['single', '{id}'],
    ['dollar', '${cost}'],
  ]) {
    assert.deepEqual(check(a, 'other', syntax).issues[0].missing, [expected]);
  }
  assert.equal(check(a, 'other', 'off').passed, 1);
  assert.equal(check('{id}', '{{id}}').issues.length, 1);
  assert.throws(() => check(a, 'x', 'bad'), RangeError);
});

test('new interpolation in the target is also detected', () => {
  assert.deepEqual(check('Hello', 'Hello {friend}').issues[0].extra, ['{friend}']);
});

test('rejects malformed inputs and non-object roots', () => {
  for (const text of ['', '{', 'null', '1', '"x"', '[]', '{"key":1,}']) {
    assert.throws(() => parseCatalog(text), CatalogError);
  }
});

test('indexes escaped strings, mixed newlines, UTF-8 BOM and arrays', () => {
  const text = '\uFEFF{\r\n "a": [\r "\\\"{}:,",\n {\n "x": null\n }]\n}';
  assert.deepEqual(
    [...parseCatalog(text).lines],
    [
      ['', 1],
      ['/a', 2],
      ['/a/0', 3],
      ['/a/1', 4],
      ['/a/1/x', 5],
    ],
  );
});

test('duplicate keys are rejected even with different escape spellings', () => {
  assert.throws(() => parseCatalog('{"obj":{"a":1,\n"\\u0061":2}}'), {
    name: 'CatalogError',
    line: 2,
    message: 'Duplicate key "/obj/a"',
  });
  assert.doesNotThrow(() => parseCatalog('{"a":{"x":true},"b":{"x":null}}'));
});

test('depth is bounded with a clear error', () => {
  const deep = '{"key":'.repeat(129) + '1' + '}'.repeat(129);
  assert.throws(() => parseCatalog(deep), /128 levels/);
});

test('round trips varied valid documents without altering input', () => {
  let seed = 1234;
  function rand(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % n;
  }
  function tree(depth) {
    if (!depth || rand(5) === 0) return [null, true, '안녕', '",:[]{}', 'a\\b\n', 1.2e-12][rand(6)];
    const items = Array.from({ length: rand(4) }, () => tree(depth - 1));
    return rand(2) ? items : Object.fromEntries(items.map((v, i) => ['~/"한글' + i, v]));
  }
  for (let i = 0; i < 300; i++) {
    const obj = { root: tree(5) };
    assert.deepEqual(compare(JSON.stringify(obj), JSON.stringify(obj, null, 2)).issues, []);
  }
});
