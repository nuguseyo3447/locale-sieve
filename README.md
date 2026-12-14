# Locale Sieve

[한국어](README.ko.md) · [Download HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/locale-sieve.html) · [CLI & API](docs/reference.md) · [MIT](LICENSE)

Compare two JSON translation files. Click an issue to jump to its line. Checks cover missing and extra keys, blank translations, type changes and placeholders.

![English and Korean checkout files with four differences](docs/preview.png)

## Browser

Open the downloaded HTML file and drop in two JSON files. In the example, replace `{{user}}` with `{{name}}` on line 3 to fix the first error.

Files stay local. Edits are temporary. **Export JSON** saves all findings, including filtered rows. The browser accepts up to 5 MiB per file.

## CLI

Run from the repository root with Node.js 20+. The first command finds four issues. The second checks the corrected file.

```sh
node bin/locale-sieve.js examples/en.json examples/ko.json
node bin/locale-sieve.js examples/en.json examples/ko.fixed.json
```

Exit codes are `0` for a clean check, `1` for translation issues and `2` for bad input. See [CLI options, the JavaScript API and GitHub Actions](docs/reference.md).

## [Other tools](tools/README.md)

| Project | Use |
| --- | --- |
| [Locale Ferry](tools/locale-ferry) | Move translations to renamed keys |
| [Plural Pairs](tools/plural-pairs) | Generate plural test cases across locales |
| [Section Relay](tools/section-relay) | Find changes in translated Markdown |

Run `npm run check` to verify the builds, tests and bilingual guide. See [CONTRIBUTING.md](CONTRIBUTING.md) for browser tests.
