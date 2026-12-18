<h1 align="center">Armarium</h1>

<p align="center">
  <a href="https://github.com/otzslayer/obsidian-armarium/releases/latest"><img src="https://img.shields.io/github/v/release/otzslayer/obsidian-armarium?label=release&amp;color=007ec6" alt="최신 릴리스 버전"></a>
  <a href="https://github.com/otzslayer/obsidian-armarium/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/otzslayer/obsidian-armarium/ci.yml?branch=main&amp;label=CI" alt="main 브랜치의 CI 상태"></a>
  <a href="https://obsidian.md"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fotzslayer%2Fobsidian-armarium%2Fmain%2Fmanifest.json&amp;query=%24.minAppVersion&amp;label=Obsidian&amp;prefix=v&amp;suffix=%2B&amp;color=7c3aed&amp;logo=obsidian" alt="필요한 최소 Obsidian 버전"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/otzslayer/obsidian-armarium?label=license&amp;color=007ec6" alt="라이선스"></a>
</p>

<p align="center">
  <strong>armārium</strong> [아르마리움] <em>라틴어, 중성 명사</em><br>
  옷, 책, 돈처럼 귀한 물건을 넣어 두는 장. 고대 로마에서는 <strong>책장</strong>도 이렇게 불렀습니다.<br>
  이 플러그인의 이름은 여기에서 따왔습니다.
</p>

<p align="center">
  <img src="docs/assets/separator.svg" alt="" width="165">
</p>

<p align="center">
  <img src="docs/assets/bookshelf.gif" alt="책장에서 책을 꺼내 상세 패널을 열고 즐겨찾기에 추가한 뒤 즐겨찾기한 책만 골라 보는 화면" width="800">
</p>

<p align="center">
  <em>A Korean-language Obsidian plugin that keeps your books as Markdown notes and shows them on a 3D bookshelf.</em>
</p>

Armarium은 읽은 책과 읽고 싶은 책을 실제 책등이 보이는 3D 책장에 꽂아 두는 Obsidian 플러그인입니다. 책은 YES24에서 제목이나 ISBN으로 찾아 등록하고, 독서 기록과 리뷰는 모두 내 볼트의 Markdown 노트에 저장합니다.

## 주요 기능

- **3D 책장**: 책마다 실제 두께와 높이에 맞춰 그립니다. 책등 이미지가 없는 책은 표지 색에 제목과 저자를 얹은 책등으로 보여 줍니다.
- **세 가지 선반 기준**: 독서 상태, 카테고리, 태그 가운데 고른 기준에 따라 책을 선반에 나눠 꽂습니다.
- **책 검색과 등록**: 국내도서와 외국도서를 YES24에서 먼저 찾고, YES24에 없는 책은 Google Books와 Open Library에서 찾습니다.
- **독서 기록**: 독서 상태는 읽고 싶음, 구매함, 읽는 중, 다 읽음, 중단 다섯 가지입니다. 읽기 시작하면 시작일이, 다 읽거나 중단하면 종료일이 남습니다. 다시 읽은 책은 지난 회차의 날짜도 보관합니다.
- **평점, 리뷰, 인용문**: 책장에서 책을 꺼내면 열리는 상세 패널에서 바로 적습니다. 평점은 다 읽었거나 중단한 책에 0.5점 단위로 매길 수 있습니다.
- **즐겨찾기**: 즐겨찾기한 책에는 리본이 달리고, 즐겨찾기한 책만 골라 볼 수도 있습니다.
- **태그 자동 생성 (선택)**: Claude, OpenAI, Gemini 가운데 하나의 API 키를 넣으면 책을 등록할 때 주제 태그를 만들어 줍니다.

데스크톱과 모바일에서 모두 쓸 수 있습니다.

## 설치

Obsidian 1.11.4 이상이 필요합니다. 아직 커뮤니티 플러그인 목록에 없어서 BRAT으로 설치하거나 파일을 직접 넣어야 합니다. BRAT으로 설치하면 새 버전이 나왔을 때 파일을 다시 옮기지 않아도 되므로 이 방법을 권합니다.

### BRAT으로 설치

1. Obsidian의 커뮤니티 플러그인에서 [BRAT](https://github.com/TfTHacker/obsidian42-brat)을 설치하고 활성화합니다.
2. 명령 팔레트에서 **BRAT: Add a beta plugin for testing**을 실행합니다.
3. `otzslayer/obsidian-armarium`을 입력하고 **Add Plugin**을 누릅니다.
4. 설정의 커뮤니티 플러그인 목록을 새로 고친 뒤 Armarium을 활성화합니다.

### 직접 설치

1. [최신 릴리스](https://github.com/otzslayer/obsidian-armarium/releases/latest)에서 `main.js`와 `manifest.json`을 내려받습니다.
2. 볼트의 `.obsidian/plugins/armarium/` 폴더를 만들고 두 파일을 넣습니다.
3. Obsidian을 다시 시작하고 설정의 커뮤니티 플러그인 목록에서 Armarium을 활성화합니다.

## 시작하기

책을 검색하려면 YES24 Open API 키가 필요합니다. YES24 회원이면 무료로 신청할 수 있고 신청하면 바로 발급됩니다.

1. [YES24 개발자 포털](https://developers.yes24.com/)에서 API 키를 발급받습니다.
2. Armarium 설정의 **YES24 API 키**에서 비밀을 새로 만들어 키를 저장합니다.
3. 명령 팔레트에서 **책 검색해서 등록**을 실행하고 제목이나 ISBN으로 책을 찾습니다.
4. 검색 결과에서 책을 고르고 독서 상태를 정한 뒤 **등록**을 누릅니다.
5. 왼쪽 리본의 책장 아이콘을 누르거나 **책장 열기** 명령을 실행합니다.

<img src="docs/assets/search-book.png" alt="제목으로 책을 검색해 표지, 저자, 출판사, 출간일이 있는 결과 목록을 보는 창" width="640">

YES24 키가 없으면 국내도서든 외국도서든 검색할 수 없습니다. 대신 **책 직접 등록** 명령으로 제목과 저자 등을 입력해 책을 등록할 수 있습니다.

## 태그 자동 생성 (선택)

Claude, OpenAI, Gemini 가운데 하나를 골라 API 키를 넣으면 책을 등록할 때 그 AI 서비스가 두 가지 일을 합니다.

- 책의 주제를 나타내는 영어 태그를 최대 10개 붙입니다. 볼트에 같은 뜻의 태그가 이미 있으면 그 태그를 쓰도록 Armarium이 AI 서비스에 요청합니다.
- 외국도서처럼 YES24 국내도서 분류가 없는 책에 카테고리를 골라 줍니다. 국내도서는 YES24 분류를 그대로 쓰므로 AI 서비스가 없어도 카테고리가 붙습니다.

이 기능을 쓰려면 Armarium 설정의 **AI 서비스**에서 서비스를 고르고, 바로 아래 칸에 그 서비스에서 발급받은 키를 저장합니다. API 사용료는 키 주인에게 청구됩니다.

| AI 서비스 | 키를 발급받는 곳                                     | 기본 모델               |
| --------- | ---------------------------------------------------- | ----------------------- |
| Claude    | [Claude Console](https://platform.claude.com/)       | `claude-haiku-5-5`      |
| OpenAI    | [OpenAI Platform](https://platform.openai.com/)      | `gpt-6-luna`            |
| Gemini    | [Google AI Studio](https://aistudio.google.com/)     | `gemini-3.5-flash-lite` |

키를 여러 개 저장해도 고른 서비스 하나에만 요청을 보냅니다. 그 서비스의 호출이 실패하면 다른 서비스로 넘어가지 않고 실패한 이유를 알려 줍니다.

키를 넣지 않아도 나머지 기능은 모두 쓸 수 있습니다. 이때 책은 태그 없이 등록되며, 나중에 키를 넣은 뒤 **카테고리와 태그 다시 만들기** 명령으로 태그를 채울 수 있습니다.

<p align="center">
  <img src="docs/assets/separator.svg" alt="" width="165">
</p>

## 명령

아래 명령은 모두 명령 팔레트에서 실행합니다. 책 노트를 열어야 하는 명령은 조건에 맞을 때만 목록에 나타납니다.

| 명령                        | 하는 일                                          | 조건                                  |
| --------------------------- | ------------------------------------------------ | ------------------------------------- |
| 책장 열기                   | 3D 책장 열기                                     | 없음                                  |
| 책 검색해서 등록            | 제목이나 ISBN으로 찾아 등록                      | YES24 키                              |
| 책 직접 등록                | 책 정보를 입력해 등록                            | 없음                                  |
| 구매함                      | 사 둔 책으로 표시                                | 읽고 싶음인 책 노트                   |
| 읽기 시작                   | 오늘을 시작일로 기록                             | 읽고 싶음, 구매함인 책 노트           |
| 다 읽음으로 표시            | 오늘을 종료일로 기록                             | 읽고 싶음, 구매함, 읽는 중인 책 노트  |
| 중단으로 표시               | 오늘을 종료일로 기록                             | 읽고 싶음, 구매함, 읽는 중인 책 노트  |
| 다시 읽기 시작              | 지난 회차를 보관하고 오늘부터 새 회차 시작       | 다 읽음, 중단인 책 노트               |
| 현재 쪽수 저장              | 읽은 쪽수 기록                                   | 읽는 중인 책 노트                     |
| 즐겨찾기 추가 또는 해제     | 즐겨찾기 표시 바꾸기                             | 책 노트                               |
| 카테고리와 태그 다시 만들기 | 빈 카테고리를 채우고 새 태그 추가                | 책 노트, 고른 AI 서비스의 키          |
| 책 높이 채우기              | 높이가 빈 책의 값을 YES24에서 받아 채우기        | YES24 키                              |
| 양장본 표시 채우기          | 제본이 빈 책이 양장본인지 YES24에서 확인         | YES24 키                              |

## 설정

| 설정                     | 설명                                                                        |
| ------------------------ | --------------------------------------------------------------------------- |
| YES24 API 키             | 책 검색에 필요한 키                                                         |
| Google Books API 키 (선택) | YES24에 없는 책을 찾을 때 쓰는 키. 비워 두면 바로 Open Library에서 검색   |
| AI 서비스                | 태그와 카테고리를 만드는 서비스. Claude(기본값), OpenAI, Gemini 중 선택     |
| 고른 서비스의 API 키 (선택) | 태그와 카테고리를 만들 때 쓰는 키                                        |
| 고른 서비스의 모델       | 태그와 카테고리를 만드는 모델. 비워 두면 그 서비스의 기본 모델 사용         |
| 카테고리 목록            | AI 서비스가 카테고리를 고를 때 쓰는 목록. 한 줄에 하나씩 입력                  |

키는 Obsidian 비밀 저장소에 저장하고, 플러그인 설정 파일에는 비밀의 이름만 남깁니다.

## 책 노트

Armarium은 책 한 권을 `armarium/` 폴더에 노트 하나로 저장합니다. 책장은 이 노트의 속성대로 책을 보여 주므로 속성 값을 직접 고치면 책장에도 반영됩니다. 아래는 가상의 책으로 만든 노트 예시입니다.

```markdown
---
title: 예시로 만든 책
author:
  - 홍길동
publisher: 예시 출판사
published_date: 2025-03-02
pages: 320
category: 인문
tags:
  - reading-habits
thickness: 21
height: 210
status: finished
start_date: 2026-11-01
end_date: 2026-11-20
past_readings:
  - 2025-04-01 ~ 2025-04-15
rating: 4.5
favorite: true
review: 두 번째로 읽으니 앞부분이 더 좋았다.
created: 2025-03-20
---

## 인용

> [!quote] p. 14
> 나중에 다시 보려고 옮겨 적은 문장
```

- `status`에는 `want-to-read`, `purchased`, `reading`, `finished`, `abandoned` 가운데 하나를 씁니다.
- `thickness`와 `height`의 단위는 mm입니다. 두께가 없으면 쪽수로 추정하고, 높이가 없으면 보통 책 높이로 그립니다.
- 양장본은 `binding: hardcover`로 표시합니다.
- 본문에는 메모를 자유롭게 써도 됩니다. 상세 패널에서 입력한 인용문은 `## 인용` 절에 추가됩니다.

## 외부 서비스와 개인정보

Armarium은 책을 찾고 이미지를 보여 주려고 아래 서비스에 직접 요청을 보냅니다. 개발자가 운영하는 서버는 없고 사용 통계도 모으지 않습니다.

| 서비스                        | 요청하는 때                                              | 보내는 정보                                                          |
| ----------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------- |
| YES24 Open API                | 책을 검색하거나 등록할 때, 책 높이나 양장본 표시를 채울 때 | 검색어, 상품 번호, API 키                                            |
| YES24 상품 페이지             | 외국도서를 등록하거나 양장본 표시를 채울 때              | 상품 번호                                                            |
| Google Books                  | YES24에 검색 결과가 없고 Google Books 키가 있을 때       | 검색어, 책 번호, API 키                                              |
| Open Library                  | YES24와 Google Books에서 찾지 못했을 때(Google Books 키가 없으면 YES24만) | 검색어, 책 번호                                                      |
| 표지와 책등 이미지를 둔 서버  | 검색 결과나 책장을 볼 때                                 | 이미지 주소                                                          |
| 설정에서 고른 AI 서비스(Claude, OpenAI, Gemini 중 하나) | 그 서비스의 키가 있고 책을 등록하거나 태그를 다시 만들 때     | 제목, 저자, 카테고리, 소개글, 목차, 카테고리 목록, 볼트의 모든 태그, API 키 |

AI 서비스에 보내는 태그에는 책 노트가 아닌 노트의 태그도 들어갑니다. 리뷰, 평점, 인용문, 본문 메모는 어디에도 보내지 않습니다.

OpenAI와 Gemini에는 응답을 서버에 저장하지 말라는 옵션(`store: false`)을 붙여 요청합니다. 다만 Gemini를 무료 등급으로 쓰면 Armarium이 보낸 내용을 Google이 [제품 개선에 사용합니다](https://ai.google.dev/gemini-api/docs/pricing). 이를 원하지 않으면 유료 등급 키를 쓰거나 다른 서비스를 골라 주세요.

표지와 책등 이미지는 볼트에 저장하지 않고 볼 때마다 주소로 불러옵니다. 그래서 인터넷에 연결되어 있지 않으면 이미지가 보이지 않을 수 있습니다.

YES24에서 찾은 책의 노트에는 소개글과 목차 같은 상품 정보가 출처 링크와 함께 저장됩니다. 이 정보를 이용할 때는 [YES24 Open API 이용약관](https://developers.yes24.com/support/terms)을 따라야 하므로 책 노트를 공개하거나 다른 사람에게 나눠 주기 전에 약관을 확인해 주세요.

<p align="center">
  <img src="docs/assets/separator.svg" alt="" width="165">
</p>

## 문제 제보와 개발

버그와 제안은 [GitHub Issues](https://github.com/otzslayer/obsidian-armarium/issues)에 남겨 주세요. 코드를 크게 바꾸려면 먼저 이슈에서 논의해 주세요.

```bash
npm ci
npm run check         # 형식, 타입, 빌드, 테스트를 한 번에 검사
npm run preview       # Obsidian 없이 http://localhost:8123에서 책장 보기
npm run deploy:dev    # .env의 ARMARIUM_VAULT에 적은 볼트로 빌드한 파일 복사
```

## 라이선스

[MIT](LICENSE)
