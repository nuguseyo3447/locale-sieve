<!-- relay:overview -->
# Translation tools

[한국어](README.ko.md) · [Locale Sieve](../README.md)

Open any HTML file offline. Run the CLI examples from the repo root with Node.js 20+.

<!-- relay:ferry -->
## [Locale Ferry](locale-ferry) · [HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/tools/locale-ferry/app.html)

Move translations when keys change. The example moves two entries and leaves both translations of “Close” for review.

```sh
node tools/locale-ferry/cli.js tools/locale-ferry/examples/old.json tools/locale-ferry/examples/new.json tools/locale-ferry/examples/ko.json
```

<!-- relay:plural -->
## [Plural Pairs](plural-pairs) · [HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/tools/plural-pairs/app.html)

Generate plural test cases. English distinguishes `1` from `1.0`. Korean uses `other` for both.

```sh
node tools/plural-pairs/cli.js --table en ko ar pl
```

<!-- relay:sections -->
## [Section Relay](section-relay) · [HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/tools/section-relay/app.html)

Check this guide and its Korean translation against the last saved review. The output lists changed sections and mismatched code blocks.

```sh
node tools/section-relay/cli.js check tools/README.md tools/README.ko.md tools/review.json
```
