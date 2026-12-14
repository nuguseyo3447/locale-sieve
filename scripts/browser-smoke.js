// Optional development check, run with Playwright installed (see CONTRIBUTING.md).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compare } from '../src/core.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('locale-sieve.html');
const source = read('examples/en.json');
const target = read('examples/ko.json');
const fixed = read('examples/ko.fixed.json');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const errors = [];

async function verify(width, locale) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, locale, offline: true });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => errors.push(request.url()));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.setContent(html);
  const query = (selector) => page.locator(selector);
  const rows = query('.row');
  const upload = (i, text) =>
    query('input[type=file]')
      .nth(i)
      .setInputFiles({
        name: 'sample.json',
        mimeType: 'application/json',
        buffer: Buffer.from(text),
      });
  const count = async (n) => assert.equal(await rows.count(), n);
  assert.equal(await query('html').getAttribute('lang'), locale);
  assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
  await count(4);
  await query('#ko').click();
  assert.equal(await query('h1').innerText(), '번역 파일 비교');
  await query('#en').click();
  await query('.filters button').filter({ hasText: 'Missing' }).click();
  await count(1);
  await rows.first().click();
  const selected = await page.evaluate(() => {
    const area = document.activeElement;
    return area.value.slice(area.selectionStart, area.selectionEnd);
  });
  assert.match(selected, /shipping/);

  // Exports always contain all findings, even when the table is filtered.
  const event = page.waitForEvent('download');
  await query('#export').click();
  const download = await event;
  assert.equal(download.suggestedFilename(), 'locale-sieve-report.json');
  const report = JSON.parse(readFileSync(await download.path(), 'utf8'));
  assert.deepEqual(report, { syntax: 'auto', ...compare(source, target) });

  await query('#reverse').click();
  assert.equal(await query('#target').inputValue(), source.trimEnd());
  await query('#reverse').click();
  await query('#syntax').selectOption('off');
  await count(3);
  await query('#syntax').selectOption('auto');
  await count(4);
  await query('#target').fill('{');
  assert.ok(await query('#export').isDisabled());
  await count(0);
  await query('#target').fill('{"x":0,"x":1}');
  assert.match(await query('.error:visible').innerText(), /Duplicate key/);
  await upload(1, fixed);
  await query('.clean').waitFor();
  assert.equal(await query('#status').innerText(), '6 passed');
  assert.ok(await query('#export').isEnabled());
  await upload(1, Buffer.from([255, 0, 0]));
  await query('.error:visible').waitFor();
  assert.ok(await query('#export').isDisabled());
  await query('#source').fill('{}');
  await query('#target').fill(JSON.stringify({ '<b>한글</b>': 'text' }));
  assert.equal(await query('.row code').innerText(), '/<b>한글<~1b>');
  assert.equal(await query('b').count(), 0);
  await query('#target').fill(
    JSON.stringify(
      Array.from({ length: 105 }, (_, i) => i).reduce((o, i) => {
        o['key' + i] = 'abc';
        return o;
      }, {}),
      null,
      2,
    ),
  );
  await count(100);
  await query('#more').click();
  await count(105);
  await rows.last().click();
  assert.ok(await query('#target').evaluate((el) => el.scrollTop > 0));
  await query('#target').fill('');
  assert.ok(await query('#export').isDisabled());
  page.once('dialog', (dialog) => dialog.accept());
  await query('#example').click();
  await count(4);
  assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
  await page.close();
  console.log('PASS offline Chromium ' + width + 'px, ' + locale);
}

try {
  for (const [width, lang] of [
    [1280, 'en'],
    [768, 'ko'],
    [390, 'ko'],
    [320, 'en'],
  ]) {
    await verify(width, lang);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
