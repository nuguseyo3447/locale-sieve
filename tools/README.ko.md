<!-- relay:overview -->
# 번역 도구

[English](README.md) · [Locale Sieve](../README.ko.md)

HTML을 내려받아 브라우저에서 열면 됩니다. 아래 명령은 Node.js 20 이상에서 저장소 최상위 폴더를 기준으로 실행합니다.

<!-- relay:ferry -->
## [Locale Ferry](locale-ferry) · [HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/tools/locale-ferry/app.html)

키 이름이 바뀌면 기존 번역을 새 키로 옮깁니다. 예제에서는 두 항목을 옮기고 “Close”의 두 번역은 검토용으로 남깁니다.

```sh
node tools/locale-ferry/cli.js tools/locale-ferry/examples/old.json tools/locale-ferry/examples/new.json tools/locale-ferry/examples/ko.json
```

<!-- relay:plural -->
## [Plural Pairs](plural-pairs) · [HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/tools/plural-pairs/app.html)

복수형 테스트를 만듭니다. 영어는 `1`과 `1.0`을 구분하고, 한국어는 둘 다 `other`입니다.

```sh
node tools/plural-pairs/cli.js --table en ko ar pl
```

<!-- relay:sections -->
## [Section Relay](section-relay) · [HTML](https://github.com/nuguseyo3447/locale-sieve/raw/refs/heads/main/tools/section-relay/app.html)

이 문서와 영문판을 마지막 검토 시점과 비교합니다. 바뀐 문단과 서로 다른 코드 블록을 표시합니다.

```sh
node tools/section-relay/cli.js check tools/README.md tools/README.ko.md tools/review.json
```
