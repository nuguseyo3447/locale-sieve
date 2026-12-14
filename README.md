# Locale Sieve

[한국어](README.ko.md) · [Download HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/locale-sieve.html) · [Releases](https://github.com/nuguseyo3447/locale-sieve/releases) · [Examples](examples) · [Contributing](CONTRIBUTING.md)

Catch broken JSON translations before a release. If `Welcome, {{name}}!` becomes `{{user}}님, 환영합니다!`, Locale Sieve shows which variable disappeared, what replaced it and where to fix it.

The browser app and the Node.js CLI use the same comparison engine. Both work offline without runtime dependencies.

![Locale Sieve comparing an English checkout screen with a Korean translation and showing four issues](docs/preview.png)

## Try the example

Download [locale-sieve.html](locale-sieve.html) with **Download raw file** on GitHub, then open the saved file in a modern browser. No server or installation is required.

1. Click **Placeholder** and select the result to jump to the translation on line 3.
2. Change `{{user}}` to `{{name}}`. The issue disappears immediately.
3. Open [ko.fixed.json](examples/ko.fixed.json) in the translation panel to see all six values pass.

Drop your own UTF-8 JSON files onto the panels or paste text. The app accepts files up to 5 MiB each. Edits stay in memory and never overwrite files. **Export JSON** downloads the full report, including issues hidden by the current filter. Reports can contain key paths and placeholder names.

## Command line

With Node.js 20 or later, run these from the project root. No install step is needed.

```sh
node bin/locale-sieve.js examples/en.json examples/ko.json
```

The first example intentionally exits with code 1. The first finding looks like this:

```text
examples/ko.json:3  [placeholder] /checkout/welcome — Missing {{name}} · Unexpected {{user}}
```

```sh
# Clean example, exits with code 0
node bin/locale-sieve.js examples/en.json examples/ko.fixed.json

# Compare several locales and save a machine-readable report
node bin/locale-sieve.js --format json en.json ko.json ja.json > report.json

# Check only double braces, taking the target from standard input
node bin/locale-sieve.js --syntax double en.json - < ko.json
```

For a project-local command, run `npm install --save-dev /path/to/locale-sieve` in your project. You can then call `locale-sieve` from npm scripts. To use it in GitHub Actions, add this step after checkout, Node.js setup and dependency installation in a project with that command installed.

```yaml
- name: Check translation files
  run: npx --no-install locale-sieve --format github locales/en.json locales/ko.json
```

| Exit | Meaning |
| --- | --- |
| 0 | No findings |
| 1 | One or more translation issues |
| 2 | Invalid options, unreadable file, duplicate key or invalid catalog |

A bad target does not prevent other targets from running. Exit 2 takes precedence. With `--format json` the CLI writes `source`, `syntax`, `results` and `errors`. Each result has a filename, a `passed` count and an `issues` array. Use `--` before filenames starting with a dash.

## Rules

| Code | Trigger |
| --- | --- |
| `missing` | A source key or array index is absent from the translation. The link points to the source. |
| `extra` | A translation key or array index is absent from the source. |
| `empty` | A nonblank string became empty or whitespace. |
| `type` | The JSON types differ. Objects, arrays and null are distinct. |
| `placeholder` | A variable was removed, added, renamed or changed to a different interpolation style. |

Paths use [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901). A literal `/` is encoded as `~1` and a literal `~` as `~0`. Line numbers start at 1. A missing subtree or a type mismatch produces one finding at its root. The pass count covers matching primitive values. Empty containers add zero. Numbers, booleans and null are checked by type only.

### Placeholder support

`--syntax auto` recognizes `{{name}}`, `{name}` and `${name}`. Choose `double`, `single`, `dollar` or `off` to narrow the check. Whitespace, order, repetition and double-brace formatter arguments are ignored. `{{- html}}` and `{{html}}` are distinct.

Use UTF-8 JSON objects with up to 128 levels below the root. Arrays compare by position. The tool checks structure and simple placeholders. It cannot evaluate translation quality or fully parse ICU plural/select syntax, printf strings or custom delimiters. For catalogs with literal braces or mixed syntaxes, select a specific mode or turn placeholder checks off.

## JavaScript API

```js
import { compare } from './src/core.js';

const result = compare('{"title":"Hi {name}"}', '{"title":"안녕하세요"}');
console.log(result.issues[0].missing); // ['{name}']
```

`compare(sourceText, targetText, { syntax: 'auto' })` returns `{ passed, issues }` and throws `CatalogError` for invalid input. For repeated comparisons, use `parseCatalog(text)` once per document and pass the parsed objects to `compareCatalogs`.

## Development

`npm run check` verifies the offline build and runs the core and CLI tests. The [contribution guide](CONTRIBUTING.md) covers browser tests, fixtures and rebuilding the app.

[MIT License](LICENSE)
