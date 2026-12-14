import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const base = 'examples/en.json';
const bad = 'examples/ko.json';
const good = 'examples/ko.fixed.json';
function run(args, input) {
  const result = spawnSync(process.execPath, ['bin/locale-sieve.js', ...args], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    encoding: 'utf8',
    input,
  });
  assert.ifError(result.error);
  return result;
}

test('returns success for clean input', () => {
  const result = run([base, good]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /6 passed, 0 issues/);
});

test('uses the correct file for each line and returns 1 for differences', () => {
  const result = run([base, bad]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /en\.json:5 +\[missing\].*ko\.json/);
  assert.match(result.stdout, /ko\.json:3 +\[placeholder\]/);
});

test('JSON output includes every valid file and gives errors precedence', () => {
  const result = run(['--format=json', base, bad, 'does-not-exist.json', good]);
  const { results, errors } = JSON.parse(result.stdout);
  assert.equal(result.status, 2);
  assert.equal(results.length, 2);
  assert.equal(results[0].issues.length, 4);
  assert.equal(results[1].passed, 6);
  assert.equal(errors[0].file, 'does-not-exist.json');
  assert.equal(result.stderr, '');
});

test('errors on duplicate keys in stdin without comparing partial input', () => {
  const result = run(['--format', 'json', '-', good], '{"x":1,\n"x":2}');
  const report = JSON.parse(result.stdout);
  assert.equal(result.status, 2);
  assert.deepEqual(report.results, []);
  assert.equal(report.errors[0].line, 2);
});

test('CLI handles stdin as the target and produces GitHub annotations', () => {
  const result = run(['--format', 'github', base, '-'], '{}');
  assert.equal(result.status, 1);
  assert.match(result.stdout, /::error file=examples\/en.json,line=2::\[missing\]/);
});

test('invalid UTF-8 does not silently become a replacement character', () => {
  const result = run([base, '-'], Buffer.from([123, 34, 255, 34, 58, 49, 125]));
  assert.equal(result.status, 2);
  assert.match(result.stdout, /Invalid UTF-8/);
});

test('invalid JSON does not print the value in diagnostics', () => {
  const result = run([base, '-'], '{"a":unquotedText}');
  assert.equal(result.status, 2);
  assert.doesNotMatch(result.stdout, /unquotedText/);
});

test('help, invalid options and missing inputs are distinguishable', () => {
  assert.equal(run(['-h']).status, 0);
  for (const argv of [
    [],
    [base],
    ['-', '-'],
    ['--wrong'],
    ['--format', 'xml', base, good],
    ['--syntax', 'bad', base, good],
  ]) {
    assert.equal(run(argv).status, 2);
  }
});
