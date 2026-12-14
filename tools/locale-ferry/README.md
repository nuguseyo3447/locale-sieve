# Locale Ferry

[Download HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/tools/locale-ferry/app.html) · [한국어](#한국어) · [MIT](LICENSE)

Move existing translations to renamed JSON keys. For example, `bag.pay` becomes `checkout.submit` and keeps `{total} 결제`.

![Two moves and three entries for review](preview.png)

## Usage

Open `app.html` offline or run with Node.js 20+.

```sh
node cli.js examples/old.json examples/new.json examples/ko.json > report.json
node cli.js --draft examples/old.json examples/new.json examples/ko.json > draft.json
```

| Result | Rule |
| --- | --- |
| Kept | Same path and source text |
| Moved | Unique exact match, old key removed, new key available |
| Review | Changed text, ambiguous match, blank value, missing translation or placeholder mismatch |
| Unused | Previous translations kept under `retired` in the report |

Review items are blank in the draft. In the example, “Close” could mean `종료` or `닫기`. Both remain in the report. Save the report before editing the draft. Use fresh filenames to avoid overwriting inputs.

`--check` exits 1 if there are moves, reviews or unused entries. Invalid input exits 2.

## API

```js
import { migrate } from './index.js';
const result = migrate('{"a":"Go"}', '{"b":"Go"}', '{"a":"이동"}');
console.log(result.draft.b); // 이동
```

Use UTF-8 JSON objects with string leaves. No arrays or duplicate keys. Paths use JSON Pointer. The bundled Locale Sieve parser checks `{id}`, `{{id}}` and `${id}`. Review context and complex ICU messages manually. Run `node --test` for tests.

## 한국어

이전 원문, 새 원문, 기존 번역을 순서대로 넣습니다. 원문이 같고 중복이 없는 항목만 자동으로 옮깁니다.

예제의 “Close”는 `종료`와 `닫기` 중 하나를 골라야 합니다. 초안에는 빈칸으로 남고, 보고서에는 두 번역이 모두 남습니다.
