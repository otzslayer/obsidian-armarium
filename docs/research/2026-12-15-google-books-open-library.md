# Google Books와 Open Library 응답 해석 메모 (2026-12-15)

#5에서 YES24에 없는 원서를 찾는 두 출처의 어댑터를 만들며 실제 응답을 받아 확인한 기록입니다. 테스트 자료는 `test/fixtures/google-books/`와 `test/fixtures/open-library/`에 있고, 아래 내용은 따로 적지 않았으면 그 자료와 2026-12-15에 보낸 요청으로 확인했습니다. Google Books의 이용 약관은 읽지 않았고, Open Library는 개발자 안내만 읽었습니다.

## Google Books

### 키와 호출 한도

- 키 없이 보낸 요청은 이 컴퓨터에서 429와 `RESOURCE_EXHAUSTED`를 받았습니다. 응답의 `quota_limit_value`가 `"0"`이라서 키 없는 요청은 하루 한도가 0으로 잡혀 있었습니다. 한 컴퓨터에서 한 번 본 결과라서 다른 환경에서도 같은지는 모릅니다.
- 이 결과 때문에 키는 선택 사항으로 두되, 키가 없으면 Google Books에 요청하지 않고 Open Library로 넘어가기로 정했습니다(ADR-0001의 결과 절).
- 키는 Google Cloud 콘솔에서 Books API를 켠 프로젝트의 API 키입니다. 요청에는 `key` 쿼리 매개변수로 붙습니다. 응답 본문과 `selfLink`에는 키가 들어가지 않으므로 저장한 응답에서 지울 것은 없었습니다.

### 검색

- `GET https://www.googleapis.com/books/v1/volumes?q=…&printType=books&maxResults=20`
- 결과가 없으면 200과 `{"kind": "books#volumes", "totalItems": 0}`이 옵니다. `items` 키 자체가 없습니다.
- ISBN은 `q=isbn:9780141439518`로 찾습니다. 어댑터는 10자리나 13자리 ISBN 모양의 검색어만 이 형태로 바꿉니다.
- 같은 책의 여러 판본이 따로 나옵니다. `The Pragmatic Programmer` 검색 결과에는 1999년판과 2019년판, 그리고 `OCLC:` 식별자만 있고 ISBN이 없는 항목이 섞여 있었습니다.

### 필드 값

- `publishedDate`는 `1999-10-20`, `2004`, `1813`처럼 아는 만큼만 적힙니다. 원작 출간 연도가 판본 출간일 자리에 오기도 합니다(`Pride and Prejudice (Penguin Classics)`의 `1813`).
- 상세 조회의 `pageCount`와 `printedPageCount`가 다를 수 있습니다. `The Pragmatic Programmer`는 352와 346이었습니다. 어댑터는 인쇄본 쪽수인 `printedPageCount`를 먼저 씁니다. 검색 결과에는 `pageCount`만 있고 그 값이 상세 조회의 `printedPageCount`와 같았습니다.
- `language`는 `en`, `de` 같은 두 글자 코드였습니다. 지역 표시가 붙은 값(`zh-CN`)은 이번 자료에 없었지만 핵심 모듈이 두 글자로 줄입니다.
- `description`에는 `<p>`, `<b>`, `<i>` 태그가 섞여 있습니다.
- `categories`는 `Computers / Programming / General` 같은 Google 분류라서 카테고리로 쓰지 않습니다(ADR-0002).
- 상세 조회의 `dimensions`에는 판형 높이만 `"24.00 cm"`(The Pragmatic Programmer), `"20.00 cm"`(Der Kleine Hobbit)처럼 cm 단위 문자열로 들어 있었습니다. 저장한 상세 응답 2개 모두에 있었고 폭과 두께는 없었습니다. 어댑터는 `<숫자> cm` 꼴만 mm로 바꿔 책 높이로 쓰고 다른 형식은 버립니다(#19).

### 표지 주소

- `imageLinks`의 주소는 모두 `http://`로 옵니다. 검색 결과에는 `smallThumbnail`과 `thumbnail`만 있고, 상세 조회에는 `small`, `medium`, `large`, `extraLarge`까지 있습니다.
- 상세 조회 주소에는 `imgtk=AFLRE7…` 매개변수가 붙고 `edge=curl`이 표지 모서리를 접힌 모양으로 그립니다. 두 매개변수를 빼고 https로 바꾼 주소(`https://books.google.com/books/content?id=5wBQEp6ruIAC&printsec=frontcover&img=1&zoom=3&source=gbs_api`)도 200과 JPEG를 돌려줬습니다. `imgtk`가 언제까지 유효한지는 확인하지 않았지만, 책 노트에 오래 남길 주소라서 빼고 저장합니다(ADR-0003).
- `imageLinks`가 없는 책에 같은 형식의 주소를 요청하면 200과 함께 1,269바이트짜리 PNG 대체 이미지가 옵니다. 그래서 응답에 `imageLinks`가 없으면 표지 주소를 만들지 않습니다.

## Open Library

### 검색

- `GET https://openlibrary.org/search.json?q=…&limit=20&fields=…`
- 검색 결과는 판본이 아니라 작품 목록입니다. `fields`에 `editions`, `editions.key` 같은 판본 필드를 넣으면 작품마다 검색어에 가장 잘 맞는 판본 하나가 `editions.docs`에 들어옵니다. 책은 판본이므로(GLOSSARY) 어댑터는 이 판본을 후보로 씁니다.
- 저자 이름은 판본이 아니라 작품의 `author_name`에서 옵니다.
- `q`에 ISBN을 그대로 넣어도, 하이픈을 넣어도(`978-0-14-143951-8`) 그 판본을 찾습니다. `isbn:` 접두어를 붙인 결과도 같았습니다.
- 결과가 없으면 200과 빈 `docs` 목록이 옵니다.
- Open Library 개발자 안내는 `User-Agent` 헤더에 앱 이름과 이메일을 넣어 달라고 합니다. 어댑터는 앱 이름만 담은 `Armarium (Obsidian plugin)`을 보냅니다. 플러그인 코드에 사용자의 이메일을 넣지 않으려고 이메일은 뺐습니다. Obsidian `requestUrl`로 이 헤더가 실제로 전달되는지는 확인하지 않았습니다.
- 같은 안내는 응답을 되도록 캐시하고 판본 하나씩 수백 번 요청하지 말라고 합니다. Armarium은 사용자가 검색할 때와 판본을 고를 때만 요청하므로 이 조건에 걸리지 않습니다.

### 상세 조회

- `GET https://openlibrary.org/api/books?bibkeys=OLID:OL7408140M&jscmd=details&format=json`
- 판본 기록 `https://openlibrary.org/books/OL7408140M.json`에는 저자가 `{"key": "/authors/OL…A"}`로만 들어 있어서 이름을 얻으려면 저자마다 한 번씩 더 요청해야 합니다. `jscmd=details`는 같은 판본 기록에 저자 이름을 붙여 한 번에 돌려줍니다.
- `jscmd=data`도 저자 이름을 주지만 `languages`가 없습니다. 또 `OL51809608M`의 저자를 `details`는 두 명, `data`는 한 명으로 돌려줬습니다.
- 없는 판본을 요청하면 200과 빈 객체 `{}`가 옵니다.

### 필드 값

- `number_of_pages`는 숫자로 올 때(`352`)도 있고 문자열로 올 때(`"331"`)도 있습니다. 값이 없고 `pagination`(`"168"`, `"xlii, 435 p. ;"`)만 있는 판본도 있습니다. 어댑터는 `pagination`을 읽지 않습니다.
- 판형 크기는 `physical_dimensions`에 `"7.6 x 4.8 x 0.9 inches"` 같은 자유 문장으로 들어 있습니다. 저장한 상세 응답 4개 가운데 `Der Kleine Hobbit` 1개에만 있었고, 세 값의 순서를 응답이 밝히지 않습니다. 응답을 더 모아 확인한 뒤에도 어댑터는 이 값을 책 높이로 읽지 않기로 했습니다(아래 "판형 크기 추가 조사").
- `description`은 문자열로 올 때도 있고 `{"type": "/type/text", "value": "…"}` 객체로 올 때도 있습니다.
- `languages`는 `[{"key": "/languages/ger"}]`처럼 MARC 세 글자 코드입니다. 어댑터가 자주 쓰는 22개 언어만 두 글자 코드로 바꾸고, 표에 없는 언어는 남기지 않습니다.
- `publish_date`는 `1999`, `2004-11`, `December 15, 2000`, `Mar 05, 2018`처럼 형식이 제각각입니다. 어댑터는 영어 날짜를 숫자로 바꾸고, 연도만이나 연월까지만 아는 값은 그대로 둡니다.
- 번역서에는 원서 제목이 `translation_of`로 들어 있습니다(`Der Kleine Hobbit` → `Hobbit`). 번역자는 `contributions`에 `"Girona, Eva, translator"` 같은 자유 문장으로만 있어서 읽지 않습니다.
- 표지는 `covers` 목록의 이미지 번호로 옵니다. 주소는 `https://covers.openlibrary.org/b/id/{번호}-L.jpg`(검색 후보는 `-M`)로 만듭니다.

### 판형 크기 추가 조사 (2026-12-18)

`physical_dimensions`를 책 높이로 쓸지 정하려고 응답을 더 모았습니다. 값이 있는 판본이 약 7%뿐이라 쓰지 않기로 했습니다.

책 이름 60개를 어댑터와 같은 검색(`q`, `limit=20`)으로 찾고, 나온 판본 1,067개의 상세 응답을 받았습니다. 책 이름은 널리 알려진 영어 책을 중심으로 직접 골랐고 독일어, 프랑스어, 스페인어, 이탈리아어, 일본어 책을 조금 섞었습니다.

| 대상 | 판형 크기가 있는 판본 |
|---|---|
| 검색에 나온 전체 판본 | 77/1,067 (7.2%) |
| 각 검색의 첫 결과 | 4/60 (6.7%) |
| ISBN이 있는 판본 | 76/881 (8.6%) |

첫 결과로 나온 작품 58개의 다른 판본 4,695개를 더 받아 봐도 7.1%였습니다. 두 표본에서 판형 크기가 있는 판본 408개의 형식은 다음과 같습니다.

- 단위는 거의 모두 `inches`나 `centimeters`입니다. `187 x 117 x 36 centimeters`처럼 mm 값에 cm를 붙인 오류도 있습니다.
- 세 값은 대부분 높이, 폭, 두께 순서입니다. `4 x 13 x 19.5 centimeters`처럼 거꾸로 적은 값도 드물게 있습니다.
- `23 x  x  centimeters`처럼 일부 값이 빠지거나 `23 x 15,5 x 5 centimeters`처럼 소수점을 쉼표로 쓴 값도 있습니다.
- 세 값이 모두 있고 큰 순서이며 첫 값이 100~400mm인 것만 고르면 365개가 남습니다. 그 가운데 표지 이미지가 있는 319개를 표지의 가로세로 비율과 비교하니 303개(95%)에서 첫 값이 높이에 가까웠습니다.
- 어긋난 16개는 주로 가로로 긴 그림책입니다. 11개가 "Where the Wild Things Are"의 여러 판본이라 이 오류율은 표본의 영향을 크게 받습니다.

쓰지 않기로 한 이유는 다음과 같습니다.

- Open Library는 YES24와 Google Books 다음에 찾는 마지막 출처이고, 여기서 등록한 책도 약 7%만 높이를 얻습니다.
- 높이를 모르는 책은 보통 책 높이(225mm)로 그리므로 책장에 문제가 생기지 않습니다.

Google Books 키 없이 원서를 많이 등록하게 되면 다시 살펴볼 만합니다. 위 조건으로 고른 365개 가운데 229개(63%)는 높이가 225mm와 20mm 넘게 달라서 책장에서 차이가 보입니다.

## 테스트 자료를 다시 받는 요청

API 응답 형식이 바뀌어 테스트 자료를 새로 받을 때 쓰는 요청입니다. Google Books 요청에는 `.env`의 `GOOGLE_BOOKS_API_KEY`를 `&key=`로 붙입니다. 저장한 뒤 `grep -l "$GOOGLE_BOOKS_API_KEY" test/fixtures/google-books/*`가 아무것도 찾지 않는지 확인합니다.

Google Books (`https://www.googleapis.com/books/v1/volumes` 기준):

| 파일 | 요청 |
|---|---|
| `search-pragmatic.json` | `?q=the+pragmatic+programmer&maxResults=20&printType=books` |
| `search-isbn.json` | `?q=isbn:9780141439518&maxResults=20&printType=books` |
| `search-none.json` | `?q=zxqvwkjh+qqqq+wxyz&maxResults=20&printType=books` |
| `detail-pragmatic.json` | `/5wBQEp6ruIAC` |
| `detail-hobbit-de.json` | `/liRYAwAACAAJ` |

Open Library 검색의 `fields`는 `key,title,author_name,editions,editions.key,editions.title,editions.subtitle,editions.publisher,editions.publish_date,editions.cover_i`입니다.

| 파일 | 요청 |
|---|---|
| `search-pragmatic.json` | `search.json?q=the+pragmatic+programmer&limit=20&fields=…` |
| `search-isbn.json` | `search.json?q=9780141439518&limit=20&fields=…` |
| `search-none.json` | `search.json?q=zxqvwkjh+qqqq&limit=20&fields=…` |
| `detail-pragmatic.json` | `api/books?bibkeys=OLID:OL7408140M&jscmd=details&format=json` |
| `detail-pride.json` | `api/books?bibkeys=OLID:OL3700132M&jscmd=details&format=json` |
| `detail-hobbit-de.json` | `api/books?bibkeys=OLID:OL9032793M&jscmd=details&format=json` |
| `detail-clean-architecture.json` | `api/books?bibkeys=OLID:OL51809608M&jscmd=details&format=json` |

응답은 `python3 -m json.tool --no-ensure-ascii --indent 1`로 정리해 저장했습니다. 검색 결과는 날마다 바뀔 수 있으므로 다시 받은 뒤에는 테스트의 기대값(첫 후보의 판본 번호 등)도 함께 확인합니다.

## 출처

- Google Books API 문서: https://developers.google.com/books/docs/v1/using
- Open Library 개발자 안내: https://openlibrary.org/developers/api
- Open Library 검색 API: https://openlibrary.org/dev/docs/api/search
- Open Library Books API: https://openlibrary.org/dev/docs/api/books
