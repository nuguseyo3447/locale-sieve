import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, defaultNumbers } from './index.js';

test('keeps 1 and 1.0 distinct', () => {
  const r = generate(['en', 'ko'], { numbers: ['0', '1', '1.0', '2'] });
  assert.deepEqual(r.cases, [
    { text: '1', precision: 0, categories: ['one', 'other'] },
    { text: '1.0', precision: 1, categories: ['other', 'other'] },
  ]);
});
test('does not invent decimal inputs for integer profiles', () => {
  const r = generate(['en', 'pl', 'cs'], { numbers: defaultNumbers(true) });
  assert.ok(r.cases.every((c) => c.precision === 0));
  assert.ok(r.unseen.cs.includes('many'));
});
test('unseen categories stay visible for a small input sample', () => {
  const r = generate(['ar', 'en'], { numbers: ['1', '1'] });
  assert.equal(r.examined, 1);
  assert.ok(r.unseen.ar.includes('two'));
  assert.ok(r.unseen.en.includes('other'));
});
test('covers Arabic categories and the French million', () => {
  const r = generate(['fr', 'ar', 'ko']);
  assert.ok(r.cases.some((c) => c.categories[0] === 'many'));
  assert.deepEqual(r.unseen.ar, []);
});
test('English ordinals cover all four endings', () => {
  const r = generate(['en', 'ko'], { type: 'ordinal' });
  assert.deepEqual(
    new Set(r.cases.map((x) => x.categories[0])),
    new Set(['one', 'two', 'few', 'other']),
  );
});
test('all observed locale pairs are preserved independently of compression', () => {
  const locales = ['pl', 'en', 'ar', 'ru', 'fr', 'sl', 'ko', 'cy'];
  const inputs = [...defaultNumbers(), '10001.0001', '44.10', '99.99'];
  for (const type of ['cardinal', 'ordinal']) {
    const r = generate(locales, { type, numbers: inputs });
    let total = 0;
    const all = inputs.map((text) =>
      locales.map((locale) => {
        const n = text.split('.')[1]?.length || 0;
        return new Intl.PluralRules(locale, {
          type,
          minimumFractionDigits: n,
          maximumFractionDigits: n,
        }).select(Number(text));
      }),
    );
    for (let i = 0; i < locales.length; i++)
      for (let j = i + 1; j < locales.length; j++) {
        const key = (c) => c[i] + '/' + c[j];
        const observed = new Set(all.map(key));
        assert.deepEqual(new Set(r.cases.map((c) => key(c.categories))), observed);
        total += observed.size;
      }
    assert.equal(total, r.observedPairs);
    assert.ok(r.cases.length < inputs.length);
  }
});
test('canonicalizes language tags, rejects duplicates and unsupported locales', () => {
  assert.deepEqual(generate(['en-us', 'KO']).locales, ['en-US', 'ko']);
  for (const list of [['en'], ['en', 'EN'], ['zz', 'ko'], ['bad_locale', 'ko']])
    assert.throws(() => generate(list));
});
test('malformed and imprecise probes fail fast', () => {
  for (const n of ['', '01', '+1', '-2', '1e3', '1.', '1.23456', '1000000000', 1])
    assert.throws(() => generate(['en', 'ko'], { numbers: [n] }));
  assert.throws(() => generate(['en', 'ko'], { type: 'money' }));
  assert.throws(() => generate(['en', 'ko'], { numbers: [] }));
});
test('deterministic for fixed inputs, with one row per pair for two locales', () => {
  const r = generate(['ru', 'ar']);
  assert.deepEqual(generate(['ru', 'ar']), r);
  assert.equal(r.cases.length, r.observedPairs);
});
