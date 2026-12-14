# Contributing

Issues and pull requests in Korean or English are welcome. 한국어로 이슈나 풀 리퀘스트를 작성해도 됩니다.

## Report a mismatch

Include two small JSON objects, the expected and actual output, the placeholder mode and your Node.js or browser version. Use invented text and keys if your catalog contains private information. A reproducible example is more useful than a full catalog.

## Make a change

Use Node.js 20 or later. The core, CLI, build script and unit tests only use the standard library.

- `src/core.js` holds parsing, line mapping and comparison. Add a regression case in `test/core.test.js` for any rule change.
- `bin/locale-sieve.js` reads files and formats diagnostics. Check exit codes and output in `test/cli.test.js`.
- `web/` contains the app template, styles and browser behavior. Keep both English and Korean UI text current.
- `examples/` contains one failing pair and a corrected target. They also supply the app's initial example.

Run `npm run build` after changing the core, web files or examples. Commit the regenerated `locale-sieve.html` together with the source changes. Do not edit the generated file directly.

```sh
npm run check
```

The optional browser suite requires Playwright for development. Use a clean checkout to run it.

```sh
npm install --no-save --ignore-scripts playwright@1.62.1
npx playwright install chromium
npm run test:browser
```

Set `CHROMIUM_PATH` to use an existing Chromium executable. The suite injects the built HTML into an offline tab, checks four viewport sizes, edits inputs, opens files and compares downloaded reports to the core. It also fails on unexpected network requests.

Before submitting a change, explain how to reproduce the original behavior, what changed and which checks you ran. Include a screenshot for a visible UI change.

## Companion projects

Each subdirectory listed in [the tools guide](tools/README.md) contains a standalone Node package with its own CLI, tests and examples. The shared offline templates live in `tools/web/`. Update them or the relevant `index.js`, then run `npm run build`. This also copies the current Locale Sieve engine into Locale Ferry. Commit the generated files. The browser suite tests both languages and compares downloaded reports with the JS APIs.

Section Relay checks the English and Korean tools guides on every `npm run check`. If you edit either, review the corresponding section in both languages, compare the commands, and create a candidate baseline using the following command.

```sh
node tools/section-relay/cli.js snapshot tools/README.md tools/README.ko.md > review.next.json
```

Review the changed section hashes against `tools/review.json` before replacing it. Do not update the baseline automatically in CI.
