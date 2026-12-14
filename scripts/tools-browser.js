import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { migrate } from '../tools/locale-ferry/index.js';
import { generate } from '../tools/plural-pairs/index.js';
import { inspect } from '../tools/section-relay/index.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const tools = ['locale-ferry', 'plural-pairs', 'section-relay'];
async function verify(name, width, locale) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, locale });
  const file = (path) =>
    readFileSync(new URL('../tools/' + name + '/' + path, import.meta.url), 'utf8');
  const $ = (selector) => page.locator(selector);
  const errors = [];
  page.setDefaultTimeout(7000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  // A local HTTPS origin gives the digest API a secure context. No live requests.
  const origin = 'https://offline.invalid/' + name;
  await page.route('**/*', (route) => {
    if (route.request().url() === origin)
      return route.fulfill({ contentType: 'text/html', body: file('app.html') });
    errors.push(route.request().url());
    return route.abort();
  });
  await page.goto(origin);
  await page.context().setOffline(true);
  await $('#report').waitFor();
  assert.equal(await $('html').getAttribute('lang'), locale);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await $('#ko').click();
  await $('#report').waitFor();
  assert.match(await $('#headline').innerText(), /[가-힣]/);
  await $('#en').click();
  await $('#report').waitFor();
  async function download(selector = '#save') {
    const promise = page.waitForEvent('download');
    await $(selector).click();
    const data = await promise;
    return JSON.parse(readFileSync(await data.path(), 'utf8'));
  }
  async function load(i, fileName) {
    await $('input[type=file]')
      .nth(i)
      .setInputFiles({
        name: fileName,
        mimeType: 'text/plain',
        buffer: Buffer.from(file('examples/' + fileName)),
      });
    await $('#report').waitFor();
  }
  async function invalid(selector) {
    await $(selector).fill('{');
    await $('#error').waitFor();
    assert.ok(await $('#save').isDisabled());
    assert.ok(await $('#report').isHidden());
  }
  const saved = await download();
  if (name === 'locale-ferry') {
    const report = migrate(...['old', 'new', 'ko'].map((x) => file('examples/' + x + '.json')));
    assert.deepEqual(saved, report);
    assert.deepEqual(await download('#secondary'), report.draft);
    await invalid('#input2');
    await load(2, 'ko.json');
    await $('#input1').fill('{"<b>label</b>":"Tag"}');
    assert.equal(await $('#output code').first().textContent(), '/<b>label<~1b>');
    assert.equal(await $('#output b').count(), 0);
  } else if (name === 'plural-pairs') {
    assert.deepEqual(saved.locales, ['en', 'ko', 'ar', 'pl']);
    assert.equal(saved.examined, 356);
    await $('#input0').fill('en,ko');
    await $('#input2').fill('0,1,1.0,2');
    assert.deepEqual(await download(), generate(['en', 'ko'], { numbers: ['0', '1', '1.0', '2'] }));
    await $('#input1').selectOption('ordinal');
    assert.equal((await download()).type, 'ordinal');
    await invalid('#input0');
  } else {
    assert.equal(saved.pending, 2);
    assert.ok(await $('#secondary').isHidden());
    await load(0, 'en.md');
    const expected = await inspect(file('examples/en.md'), file('examples/ko.md'));
    assert.deepEqual(await download('#secondary'), expected.baseline);
    assert.equal((await download()).pending, 0);
    await $('#input2').fill('');
    await $('#report').waitFor();
    assert.equal((await download()).mode, 'structure');
    await invalid('#input2');
  }
  page.once('dialog', (dialog) => dialog.accept());
  await $('#reset').click();
  await $('#report').waitFor();
  assert.deepEqual(await download(), saved);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS ' + name + ' / ' + locale + ' / ' + width + 'px');
}
try {
  for (const name of tools) {
    for (const [width, lang] of [
      [1280, 'en'],
      [375, 'ko'],
    ])
      await verify(name, width, lang);
  }
} finally {
  await browser.close();
}
