import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

function run(name, ...args) {
  const result = spawnSync(process.execPath, ['cli.js', ...args], {
    encoding: 'utf8',
    cwd: fileURLToPath(new URL('../tools/' + name + '/', import.meta.url)),
  });
  assert.ifError(result.error);
  return result;
}
test('each CLI explains usage and distinguishes malformed calls', () => {
  for (const name of ['locale-ferry', 'plural-pairs', 'section-relay']) {
    assert.match(run(name, '-h').stdout, /Usage:/);
    assert.equal(run(name).status, 2);
    assert.equal(run(name, '--wrong').status, 2);
  }
});
test('Ferry exports a separate draft, optionally failing CI for review', () => {
  const args = ['examples/old.json', 'examples/new.json', 'examples/ko.json'];
  const r = run('locale-ferry', ...args);
  assert.equal(r.status, 0);
  const draft = run('locale-ferry', '--draft', '--check', ...args);
  assert.equal(draft.status, 1);
  assert.deepEqual(JSON.parse(draft.stdout), JSON.parse(r.stdout).draft);
  assert.equal(run('locale-ferry', '--check', args[0], args[0], args[2]).status, 0);
});
test('Plural Pairs accepts explicit digits without numeric coercion', () => {
  const r = run('plural-pairs', 'en', 'ko', '--numbers', '1,1.0', '--table');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, 'input\ten\tko\n1\tone\tother\n1.0\tother\tother\n');
  assert.equal(run('plural-pairs', 'en', 'ko', '--integers', '--numbers', '1').status, 2);
});
test('Section Relay traces edits to a committed baseline', () => {
  const args = ['examples/en.md', 'examples/ko.md', 'examples/review.json'];
  const clean = run('section-relay', 'check', ...args);
  assert.equal(clean.status, 0);
  assert.match(clean.stdout, /0 of 3/);
  const changed = run('section-relay', 'check', 'examples/changed.md', ...args.slice(1), '--json');
  assert.equal(changed.status, 1);
  assert.equal(JSON.parse(changed.stdout).pending, 2);
  assert.equal(run('section-relay', 'snapshot', 'examples/changed.md', args[1]).status, 2);
});
