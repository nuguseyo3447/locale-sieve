# Section Relay

[Download HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/tools/section-relay/app.html) · [한국어](#한국어) · [MIT](LICENSE)

Track changes in translated Markdown. Match sections by ID even when headings or positions change.

![A changed paragraph and a mismatched command](preview.png)

## Usage

Open `app.html` offline or run with Node.js 20+.

```sh
node cli.js check examples/en.md examples/ko.md examples/review.json
node cli.js check examples/changed.md examples/ko.md examples/review.json --json
```

The second check finds two edits. The Node requirement changed from 20 to 22, and `npm start` became `npm run dev`.

## Set up a review

1. Start each document and each section with a matching ID on its own line.
2. Run `check` without a baseline to compare IDs and fenced code.
3. Review both texts. Run `snapshot` to a new file and inspect the changes before committing it.
4. Pass the committed file to `check` in CI. Keep baseline updates manual.

```md
<!-- relay:setup -->
## Setup
Install Node.js 20.
```

```sh
node cli.js snapshot examples/en.md examples/ko.md > review.next.json
node cli.js check examples/en.md examples/ko.md review.next.json
```

Exit codes are `0` for clean, `1` for pending review and `2` for invalid input. The baseline stores IDs and SHA-256 hashes. Edits on either side need review. Matching hashes only indicate unchanged text.

## API

```js
import { inspect, snapshot } from './index.js';
const a = '<!-- relay:start -->\nStart';
const b = '<!-- relay:start -->\n시작';
const previous = await snapshot(a, b);
console.log((await inspect(a + '!', b, previous)).sections[0].status); // source-edited
```

IDs start with an ASCII letter or digit and may include `.`, `-` and `_`. Line endings and trailing blank lines are normalized. Use top-level backtick or tilde fences. Code and language labels must match exactly. Nested fences, front matter and localized code examples are unsupported. The browser requires Web Crypto. Run `node --test` for tests.

## 한국어

원문과 번역문의 같은 문단 앞에 `<!-- relay:setup -->`처럼 ID를 붙입니다. ID와 코드 블록이 일치하면 두 문서를 검토한 뒤 **비교 기준 저장**을 누르세요.

다음 검사에 이 JSON을 넣으면 어느 쪽 문단이 바뀌었는지 표시합니다. 파일을 비우면 ID와 코드만 비교합니다.
