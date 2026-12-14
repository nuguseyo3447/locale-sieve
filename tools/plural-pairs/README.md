# Plural Pairs

[Download HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/tools/plural-pairs/app.html) · [한국어](#한국어) · [MIT](LICENSE)

Generate plural tests for 2–8 locales. English selects `one` for `1` and `other` for `1.0`. Korean selects `other` for both.

![Plural categories for English, Korean, Arabic and Polish](preview.png)

## Usage

Open `app.html` offline or run with Node.js 20+.

```sh
node cli.js en ko ar pl > cases.json
node examples/verify.js cases.json
node cli.js --table --numbers 0,1,1.0,2 en ko
node cli.js --ordinal --integers en fr cy
```

Save a fixture before upgrading Node or ICU. Run `verify.js` again after the upgrade to check for category changes. `--table` prints tab-separated values. Invalid input exits 2.

## Coverage

For each pair of locales, record every category combination in the sample. Keep `1` and `1.0` if they differ, then pick the number covering the most remaining combinations. Remove redundant picks.

The default `en ko ar pl` run on Node 24 with ICU 78.3 reduced 356 inputs to 15 tests covering all 38 observed pairs. Other runtimes may differ. Coverage applies to the input sample only. The result need not be the smallest possible set. JSON lists unobserved categories under `unseen`.

## API

```js
import { generate } from './index.js';
const result = generate(['en', 'ko'], { numbers: ['0', '1', '1.0', '2'] });
console.log(result.cases.map(row => row.text)); // ['1', '1.0']
```

Uses `Intl.PluralRules` with BCP 47 locales. Accepts up to 5,000 unsigned decimal strings with up to nine integer and four fractional digits. Run `node --test` to verify pair coverage.

## 한국어

언어 코드와 숫자를 쉼표로 구분해 넣습니다. 숫자를 비우면 기본 표본 356개를 씁니다. `1.0`의 끝자리 0도 검사에 사용합니다.

저장한 JSON은 입력 범위에서 확인한 언어별 복수형 조합을 재현합니다. 서비스에서 쓰는 수량이 따로 있으면 직접 입력하세요.
