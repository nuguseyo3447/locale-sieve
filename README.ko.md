# Locale Sieve

[English](README.md) · [HTML 다운로드](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/locale-sieve.html) · [CLI와 API](docs/reference.md) · [MIT](LICENSE)

원본과 번역본 JSON을 비교합니다. 빠지거나 추가된 키, 빈 값, 자료형과 변수 차이를 찾습니다. 결과를 누르면 해당 줄로 이동합니다.

![영어 원본과 한국어 번역본의 차이 네 건](docs/preview.ko.png)

## 브라우저

HTML 파일을 내려받아 열고 각 칸에 JSON 파일을 넣으세요. 예제에서는 번역본 3번째 줄의 `{{user}}`를 `{{name}}`으로 바꾸면 첫 번째 오류가 사라집니다.

파일당 5 MiB까지 열 수 있습니다. 파일을 외부로 전송하거나 덮어쓰지 않습니다. **JSON 저장**은 필터로 숨긴 항목까지 포함한 전체 검사 결과를 저장합니다.

## CLI

Node.js 20 이상에서 실행합니다. 첫 명령은 오류 4건을 찾고, 두 번째 명령은 수정한 번역본을 검사합니다.

```sh
node bin/locale-sieve.js examples/en.json examples/ko.json
node bin/locale-sieve.js examples/en.json examples/ko.fixed.json
```

종료 코드는 정상 `0`, 번역 오류 `1`, 입력 오류 `2`입니다. 여러 파일을 검사할 때는 원본 뒤에 번역본을 나열합니다.

```sh
node bin/locale-sieve.js --format json en.json ko.json ja.json > report.json
```

`--syntax`로 변수 형식을 지정합니다. `double`은 `{{name}}`, `single`은 `{name}`, `dollar`는 `${name}`만 검사합니다. 기본값은 `auto`, 끄려면 `off`입니다. ICU 복수형과 printf 문법은 지원하지 않습니다.

## [다른 도구](tools/README.ko.md)

| 프로젝트 | 용도 |
| --- | --- |
| [Locale Ferry](tools/locale-ferry) | 이름이 바뀐 키로 번역 이동 |
| [Plural Pairs](tools/plural-pairs) | 언어별 복수형 테스트 생성 |
| [Section Relay](tools/section-relay) | 번역 문서의 문단별 변경 확인 |

빌드와 테스트는 `npm run check`로 실행합니다. [기여 방법](CONTRIBUTING.md)
