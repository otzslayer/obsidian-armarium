# 책장 디자인 레퍼런스 조사 (2026-12-15)

#17에서 책장, 선반, 책 상자의 디자인 방향을 정하려고 네 가지를 조사한 기록입니다. 뉴욕 공립 도서관 책장의 재료와 색, kellygrass/livres의 책장 렌더링, CSS 3D 책의 그림자와 질감 기법, 책장에서 독서 진행률을 보여 주는 방식입니다. 확인한 사실과 그 사실에서 끌어낸 디자인 제안을 나눠 적었고, 출처 없이 추론한 내용에는 "추론"이라고 표시했습니다.

## 뉴욕 공립 도서관 책장

1차 자료는 뉴욕시 랜드마크 보존위원회의 지정 보고서 LP-2592(2017)입니다(https://s-media.nyc.gov/agencies/lpc/lp/2592.pdf). 따로 적지 않은 인용은 모두 이 보고서에서 왔습니다.

### 확인한 사실

- 로즈 열람실(Rose Main Reading Room) 책장은 화이트 오크입니다. 보고서는 "Of simple design, using American white oak, both levels of bookcases have a consistent shelf width"라고 적고, 세로 칸막이와 발코니 난간이 일정한 리듬을 만들어 "books (and their gilded spines) to stand out as decoration"이라고 설명합니다(8쪽).
  - 월넛을 쓴 곳은 지도실(Map Division)뿐입니다. 지도실 목재는 "American black walnut"입니다(Davis Brody Bond 설명, Antiques and the Arts 기사).
- 책장은 같은 폭의 칸(bay)으로 나뉘고 칸 사이를 오크 기둥이 가릅니다. 아래 책장 위로 발코니가 있고 발코니 난간은 그리스 뇌문(Greek key) 무늬의 청동입니다. 책장 밑동에는 청동 격자(grille)가 있고 그 밑에 크림색 대리석 단이 있습니다(14~15쪽).
- 달걀과 화살촉 무늬, 치형(dentil) 같은 장식은 책장이 아니라 천장 아래 석고 코니스에 있습니다(13, 15쪽). 선반 자체는 장식 없는 각진 판재입니다(사진 관찰).
- 열람실 독서등은 초록 갓이 아니라 청동 받침에 청동 갓입니다. "these handsome electric fixtures have bronze bases and shades"(9쪽).
- 높은 아치 창이 책장 위에 있고, 지금은 발코니 아래쪽과 발코니 책장 위에 숨긴 조명이 책장을 위에서 비춥니다(16쪽의 비역사적 추가 설비 목록). 2016년 LED로 바꾼 샹들리에의 색온도는 공개 자료에서 찾지 못했습니다. 그래서 "2700K" 같은 값은 쓰지 않았습니다.
- 1997~98년 보수 때 목재를 다시 마감했다는 기록은 있지만 착색제나 광택 정도를 밝힌 자료는 없습니다(10쪽).

### 색 추정값

위키미디어 공용의 사진에서 12×12px 평균을 뽑고 채도를 25~40% 낮춘 값입니다. 사진이 따뜻한 쪽으로 보정되어 있어 원래 값(예: 조명 받은 오크 #B75B08)은 지나치게 주황색입니다. 측정값이 아니라 추정값입니다.

| 쓰임 | 밝음 | 기준 | 어두움 |
|---|---|---|---|
| 오크 면(기둥, 앞턱) | `#C98A4B` | `#A8682E` | `#7A4520` |
| 선반 앞턱 윗면의 빛 | `#E0A867` | | |
| 선반 안쪽과 뒤판 | `#2A160B` | | `#140B05` |
| 청동(난간, 격자, 등 받침) | `#6B5636` | `#4A3C29` | `#2E251C` |
| 금박 글자, 천장 금박 | `#D4AE5C` | `#B08A3E` | |

참고 사진:

- 책장 칸, 선반 앞턱, 그늘진 뒤판, 발코니가 함께 보이는 사진: https://commons.wikimedia.org/wiki/File:Stephen_A._Schwarzman_Building,_Line_of_Books.jpg
- 발코니의 조각 프리즈와 청동 난간: https://commons.wikimedia.org/wiki/File:The_Rose_Reading_Room_Railing_Detail.jpg
- 선반에 꽂힌 천 장정 책: https://commons.wikimedia.org/wiki/File:Catullus_Books_NYPL_Rose_Main_Reading_Room.jpg

## kellygrass/livres의 책장

livres(MIT 라이선스)는 3D 책장을 그리는 Obsidian 플러그인입니다. 렌더링은 `src/etagere.ts`와 `styles.css`에 있습니다.

- 책등 색은 표지 이미지에서 가장 많은 색 묶음을 고릅니다. Armarium의 `representativeColor`와 같은 방식입니다. 표지가 없는 책은 모두 회색 `#969696` 한 가지로 칠합니다. 스크린숏의 흰색, 검은색, 원색 책등은 모두 실제 표지에서 온 색입니다.
- 글자색은 휘도 0.58을 기준으로 검정과 흰색 중에서 고릅니다.
- 제목은 위쪽, 저자는 아래쪽에 둡니다(`justify-content: space-between`). 제목은 `600 12.5px` 산세리프이고, 저자는 성만 `8px`, 대문자, 자간 `.16em`, 불투명도 0.62로 씁니다. 글자는 `writing-mode: vertical-rl`에 `rotate(180deg)`를 더해 아래에서 위로 읽힙니다(프랑스식 책등).
- 책 높이는 책 id의 FNV-1a 해시로 기준 높이의 84~100% 사이에서 정합니다. 두께는 쪽수에서 계산합니다.
- 책등 배경은 양 끝 22% 구간을 14% 어둡게 하는 가로 그라디언트, 1px 밝은 선과 어두운 선(`inset box-shadow`), soft-light로 겹친 종이 질감 JPEG입니다.
- 윗면은 크림색 `#f1ede4` 종이 단면을 표지 색 띠 두 개가 감쌉니다. 윗면이 보이는 이유는 가운데 책을 최대 8도 앞으로 기울이고 시점을 책보다 위에 두었기 때문입니다(`perspective-origin: 50% 22%`).
- 선반 판, 바닥 그림자, 진행률 표시는 없습니다.

## CSS 3D 책의 그림자와 질감

- `preserve-3d`를 평면으로 만드는 속성: `overflow`(`visible`과 `clip` 제외), `opacity < 1`, `filter`, `clip-path`, `isolation: isolate`, `mask`, `mix-blend-mode`, `contain: paint`(https://drafts.csswg.org/css-transforms-2/#grouping-property-values). `box-shadow`는 여기에 없습니다. 그래서 책 상자 요소에는 이 속성들을 걸지 않고, 바깥 요소나 각 면에만 겁니다.
- 바닥 그림자는 `filter: blur()` 대신 radial-gradient 타원으로 그립니다. 흐림 효과는 그리기 비용이 커서(https://web.dev/articles/simplify-paint-complexity-and-reduce-paint-areas) 책 100권에 하나씩 걸면 스크롤이 무거워집니다.
- 여러 겹의 그림자는 그림자 하나보다 자연스럽고(https://tobiasahlin.com/blog/layered-smooth-box-shadows/), 그림자 색을 검정 대신 그림자가 지는 면의 색조로 물들이면 더 자연스럽습니다(https://www.joshwcomeau.com/css/designing-shadows/). 비용 때문에 꺼낸 책 하나에만 씁니다.
- 나무결은 SVG `feTurbulence`를 data URI 배경 타일로 씁니다. 가로 주파수를 작게 하면 결 무늬가 됩니다(https://tympanus.net/codrops/2019/02/19/svg-filter-effects-creating-texture-with-feturbulence/). `filter: url()`로 요소마다 걸면 칠할 때마다 다시 계산하므로 배경 이미지로만 씁니다(추론).
- 책장 조명은 칸 위쪽에서 내려오는 따뜻한 radial-gradient와 아래로 갈수록 어두워지는 linear-gradient를 겹쳐 흉내 냅니다(https://una.im/vignettes/).

## 독서 진행률 표시

조사한 제품 가운데 책등이나 표지 위에 진행률을 그리는 제품은 없었습니다.

- Kindle은 2026년 12월 서재 개편에서 진행률을 표지와 겹치지 않도록 표지 아래로 옮겼습니다(https://blog.the-ebook-reader.com/2026/12/08/kindles-getting-new-tags-features-and-new-look-for-library-view/).
- Libby는 서가에 퍼센트 글자만 보여 줍니다(https://help.libbyapp.com/en-us/6045.htm).
- Obsidian의 Books and Reviews 플러그인은 책등 책장에는 진행률을 그리지 않고 책 상세 화면에만 막대를 둡니다(https://community.obsidian.md/plugins/books-and-reviews). livres는 진행률이 아예 없습니다.

Armarium 책장의 지금 각도(`rotateX(-6deg) rotateY(-10deg)`)에서는 책머리가 거의 옆으로 누워 보이지 않고 책배는 반대쪽을 봅니다. 책 사이 24px 틈도 앞표지가 약 21px 차지합니다. 그래서 책머리에 꽂은 쪽지, 책배 색칠, 책 사이 막대는 쓸 수 없습니다. 남는 후보는 셋입니다.

- 선반 앞턱에 붙인 폭 고정 라벨 띠: 책 두께와 관계없이 같은 폭이라 8px 책에서도 진행 정도가 보입니다.
- 선반 앞턱으로 늘어뜨린 가름끈: 고전 도서관 분위기에 가장 잘 맞지만 읽는 중이라는 사실만 드러납니다. 제본소는 가름끈 폭을 1/8~3/8인치로 권합니다(https://www.friesens.com/books/specialty-options/specialty-accessories/marker-ribbons/).
- 책장에서 빼고 상세 패널에만 표시: 가장 깔끔하지만 책장만 보고는 진행 정도를 알 수 없습니다.

## 정한 방향

조사 결과를 보고 사용자와 다음과 같이 정했습니다(#17).

- 책장은 테마와 관계없이 같은 오크색으로 그립니다. 선반 안쪽 뒤판의 그늘만 밝은 테마에서는 짙은 갈색, 어두운 테마에서는 거의 검정으로 바꿉니다.
- 선반은 오크 틀, 위에서 빛을 받는 어두운 뒤판, 앞턱이 있는 선반 판, 윗단의 놋쇠 이름판으로 그립니다. 발코니 난간, 청동 격자, 세로 홈 기둥 같은 장식은 작은 화면에서 잘 보이지 않아 넣지 않았습니다.
- 눈 높이를 책보다 위에 두어 책머리 종이 단면이 보이게 하고, 책 밑동에는 흐림 필터 없이 그라디언트로 접촉 그림자를 그립니다.
- 표지가 있는 합성 책등은 지금처럼 표지 대표색을 씁니다. 표지도 없는 책은 livres처럼 회색 한 가지로 칠하지 않고, 제목으로 고른 천 장정 색 여덟 가지 중 하나를 씁니다.
- 합성 책등의 제목은 위, 저자는 아래에 둡니다. livres의 `rotate(180deg)`는 한글을 거꾸로 세우므로 쓰지 않고, 한국과 영미 책등처럼 위에서 아래로 읽게 둡니다.
- 진행률은 책장에서 없애고 꺼낸 책의 상세 패널과 책 버튼 이름에서만 보여 줍니다. 세 후보를 시안으로 비교한 뒤 책등과 표지를 가리지 않는 조건을 가장 깔끔하게 지키는 안을 골랐습니다.
- 책 높이는 책장이 책마다 다르게 그릴 수 있게만 만들었습니다. YES24 상세 응답의 `length`(mm)를 책 노트에 저장하는 일은 #19에서 합니다.
