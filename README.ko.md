# Locale Sieve

[English](README.md) · [HTML 다운로드](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/locale-sieve.html) · [릴리스](https://github.com/nuguseyo3447/locale-sieve/releases) · [예제 파일](examples) · [기여 안내](CONTRIBUTING.md)

`Welcome, {{name}}!`을 `{{user}}님, 환영합니다!`로 번역하면 프로그램이 이름을 표시하지 못할 수 있습니다. Locale Sieve는 번역 JSON을 비교해 사라진 변수와 새로 생긴 변수를 보여 주고, 수정할 줄로 안내합니다.

브라우저와 Node.js 명령줄 도구가 같은 검사 코드를 사용합니다. 두 버전 모두 외부 라이브러리나 네트워크 연결 없이 실행됩니다.

![영어와 한국어 결제 화면의 번역 파일을 비교하고 네 가지 문제를 표시한 화면](docs/preview.ko.png)

## 예제로 시작하기

GitHub에서 [locale-sieve.html](locale-sieve.html)을 열고 **Download raw file** 버튼으로 저장하세요. 저장한 HTML 파일을 최신 브라우저로 열면 바로 실행됩니다. 화면 오른쪽 위에서 **한국어**로 전환할 수 있습니다.

1. **변수 불일치**를 선택하고 결과를 누르면 번역본 3번째 줄이 선택됩니다.
2. `{{user}}`를 `{{name}}`으로 바꾸면 해당 문제가 사라집니다.
3. 번역본 칸에서 **파일 열기**로 [ko.fixed.json](examples/ko.fixed.json)을 열면 6개 항목이 모두 통과합니다.

직접 검사하려면 왼쪽에 원본을, 오른쪽에 번역본을 넣으세요. 각 칸에 텍스트를 붙여 넣거나 UTF-8 JSON 파일을 끌어다 놓을 수 있습니다. 파일당 최대 5 MiB이며 더 큰 파일은 CLI로 검사하세요.

편집한 내용은 메모리에만 남습니다. 원본 파일을 덮어쓰지 않으며 페이지를 닫으면 편집한 내용이 사라집니다. **JSON 저장**은 현재 필터와 상관없이 전체 검사 보고서를 내려받습니다. 보고서에 키 경로와 변수 이름이 포함될 수 있습니다.

## 명령줄에서 검사하기

Node.js 20 이상이 있으면 프로젝트 폴더에서 바로 실행할 수 있습니다.

```sh
node bin/locale-sieve.js examples/en.json examples/ko.json
```

위 예제는 일부러 네 가지 문제가 있는 파일을 검사해 종료 코드 1을 반환합니다. 아래 명령은 고친 파일을 검사해 종료 코드 0을 반환합니다.

```sh
node bin/locale-sieve.js examples/en.json examples/ko.fixed.json
```

여러 언어를 동시에 검사하려면 첫 번째 인수에 원본을 넣고 그 뒤에 번역 파일을 나열하세요.

```sh
node bin/locale-sieve.js --format json en.json ko.json ja.json > report.json
```

| 종료 코드 | 의미 |
| --- | --- |
| 0 | 발견된 문제 없음 |
| 1 | 번역 차이 발견 |
| 2 | 잘못된 옵션, 파일 읽기 실패, 중복 키 또는 JSON 형식 오류 |

입력 오류가 있으면 종료 코드 2가 우선합니다. 번역본 하나를 읽지 못해도 다른 번역본을 계속 검사합니다. `--format github`로 실행하면 GitHub Actions에서 파일과 줄 번호를 확인할 수 있습니다. 입력 파일 하나를 `-`로 지정하면 표준 입력에서 읽습니다.

## 검사 기준

| 항목 | 확인하는 내용 |
| --- | --- |
| 누락 | 번역본에서 사라진 키 또는 배열 항목. 이 경우 원본 줄로 이동합니다. |
| 추가 | 원본에 없는 키 또는 배열 항목 |
| 빈 값 | 내용이 있던 문자열이 빈 문자열이나 공백으로 변경됨 |
| 자료형 | 객체, 배열, 문자열, 숫자, 불리언, null 사이의 자료형 변경 |
| 변수 불일치 | 변수 이름, 존재 여부 또는 표기 형식이 바뀜 |

경로는 [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901) 형식입니다. 키에 들어 있는 `/`는 `~1`로, `~`는 `~0`으로 표시합니다. 배열은 순서대로 비교하며, 하위 구조 전체가 사라졌거나 자료형이 바뀌면 그 위치에 문제 한 건만 표시합니다. 통과 수에는 비교가 끝난 개별 값만 포함됩니다. 숫자, 불리언, null은 자료형만 검사합니다.

`--syntax auto`는 `{{name}}`, `{name}`, `${name}`을 모두 검사합니다. 한 가지 형식만 검사하려면 각각 `double`, `single`, `dollar`를 선택하세요. `off`로 끌 수 있습니다. 변수 순서와 반복 횟수, 공백, 이중 중괄호 안의 서식 옵션은 무시합니다. `{{- html}}`과 `{{html}}`은 구별합니다.

최상위 값은 JSON 객체여야 합니다. 중첩은 최상위 아래 128단계까지 지원합니다. 번역의 자연스러움은 평가하지 않습니다. ICU 복수형·조건문, printf 또는 사용자 정의 구분자는 완전히 해석하지 못합니다. 중괄호가 일반 문자로 쓰인 파일에서는 변수 형식을 한정하거나 검사를 끄세요.

[JavaScript API와 GitHub Actions 예시](README.md) · [MIT 라이선스](LICENSE)
