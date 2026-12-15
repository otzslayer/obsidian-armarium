# 책 상세 패널 디자인 조사와 수정안 (2026-12-15)

책장에서 책을 꺼내면 옆이나 아래에 뜨는 책 상세 패널을 다시 설계하려고 세 갈래를 조사한 기록입니다. 독서 기록 앱이 책 한 권의 상세 화면을 어떻게 짜는지, Obsidian과 독서 관련 플러그인의 관례가 무엇인지, 인스펙터(선택한 항목의 세부 정보를 옆에 띄우는 패널)를 다룬 디자인 지침과 제품이 무엇을 권하는지를 봤습니다. 확인한 사실에는 출처를 달았고, 출처 없이 끌어낸 내용에는 "추론"이라고 표시했습니다. 수정안 가운데 무엇을 구현했는지는 마지막 절 "정한 것"에 적었습니다.

조사에는 한계가 하나 있습니다. 다른 앱의 실제 상세 화면은 한 번도 직접 보지 못했습니다. 웹 페이지 글과 App Store 소개문만 읽었고, hardcover.app과 literal.club 본문은 요청이 거부됐습니다. 그래서 다른 앱이 정보를 어떤 순서로 놓는지, 독서 상태 버튼이 화면 어디에 있는지는 확인한 사실이 아닙니다. 아래 수정안 가운데 배치를 다룬 항목은 지침 문서와 지금 패널의 관찰에 기대고 있습니다.

## 지금 패널

![지금 패널: 읽는 중, 다 읽음, 읽고 싶음](assets/detail-panel-current.png)

`npm run preview:shot`으로 찍은 화면이고, 왼쪽부터 읽는 중(사피엔스), 다 읽음(희랍어 시간), 읽고 싶음(총, 균, 쇠)입니다. 미리보기는 Obsidian 버튼 모양을 흉내 내지 않아서 버튼이 브라우저 기본 모양으로 보입니다. 아래 관찰은 버튼 모양과 관계없는 배치와 흐름만 다룹니다.

- 독서 상태를 보여 주는 줄과 독서 상태를 바꾸는 버튼이 떨어져 있습니다. "읽는 중"은 위에서 두 번째 묶음에 있는데 "다 읽음으로 표시"는 리뷰와 인용문 입력란을 지나 맨 아래에 있습니다.
- 진행률은 보여 주기만 합니다. 현재 쪽수는 명령 팔레트의 `save-current-page` 명령(`src/main.ts`)으로만 저장할 수 있어서 진행률 막대를 보고 있어도 패널에서는 고칠 수 없습니다.
- 리뷰와 인용문이 언제나 빈 입력란으로 열려 있습니다. 읽고 싶음인 책에도 입력란 두 개와 비활성 버튼 두 개("리뷰 저장", "인용문 추가")가 보여서 패널 높이의 절반 가까이를 입력 양식이 차지합니다. 이미 저장한 리뷰도 입력란 안에 있어 읽는 글이 아니라 고치는 중인 글처럼 보입니다.
- 패널 전체에 같은 굵기의 구분선이 다섯 개 있습니다. 모든 묶음이 같은 구분선과 같은 간격으로 나뉘어 있어 무엇을 먼저 봐야 하는지 드러나지 않습니다.
- 강조 버튼(`.mod-cta`)이 "책 노트 열기"에 붙어 있습니다. 독서 상태 바꾸기처럼 패널 안에서 끝나는 동작보다 패널을 떠나는 동작이 더 눈에 띕니다. 미리보기에서는 이 강조가 보이지 않지만 Obsidian에서는 강조색으로 칠해집니다.
- 독서 기록은 번호 목록으로 모든 회차를 늘어놓습니다. 지금 회차("3. 2026-11-01 ~")와 지난 회차가 같은 모양이라 지금 회차를 찾으려면 끝까지 읽어야 합니다.

## 독서 기록 앱

- 독서 상태
  - Goodreads는 Want to Read, Currently Reading, Read, Did Not Finish 네 상태를 둡니다(https://www.goodreads.com/blog/show/817).
  - 북적북적은 읽은, 읽고있는, 읽고싶은, 중단한 네 상태를 둡니다(https://apps.apple.com/KR/app/id1472538417).
  - 리더스는 책마다 '읽고 싶음', '읽는 중', '읽음' 버튼을 둡니다(https://apps.apple.com/KR/app/id1470113337).
  - Apple Books는 Mac에서 메뉴의 "Mark as Finished"와 "Mark as Still Reading"으로 상태를 바꿉니다(https://support.apple.com/guide/books/ibks33867842/mac).
- 진행률
  - StoryGraph는 2021년 3월부터 진행률을 올릴 때 비공개 메모를 붙일 수 있고, 이 메모가 독서 일지가 됩니다(https://roadmap.thestorygraph.com/changelog/page-tracking-and-progress-notes).
  - Hardcover는 2024년 7월에 책마다 Journal을 내놨습니다. 원래 요청은 읽는 중 팝업을 떠나지 않고 진행률, 메모, 인용을 남기게 해 달라는 것이었고, 팀이 이 요청을 "Released"로 닫았습니다(https://roadmap.hardcover.app/feature-requests/posts/reader-s-journey). 팝업 안에서 처리하는 흐름이 그대로 출시됐는지는 화면으로 확인하지 못했습니다.
  - Fable은 메뉴에서 "update progress"를 골라 숫자를 새로 넣어야 해서 번거롭다는 사용자 리뷰가 있습니다(https://apps.apple.com/us/app/fable-books-tv/id1488170618).
- 평점과 리뷰
  - StoryGraph는 책을 읽음으로 표시하면 리뷰를 쓰라고 제안하고, 사용자가 거절할 수 있습니다. 평점은 0.25 단위입니다(https://bookriot.com/do-goodreads-and-storygraph-users-rate-books-differently/). 평점을 그 제안 화면에서 매기는지는 글에 나오지 않습니다.
  - StoryGraph의 리뷰는 판마다 하나이고, 다시 읽은 뒤의 감상은 기존 리뷰 아래에 덧붙이라고 안내합니다(https://thestorygraph.freshdesk.com/support/solutions/articles/79000141973-tracking-rereads-on-the-storygraph).
  - Goodreads는 리뷰를 별도의 편집 화면에서 씁니다(https://www.goodreads.com/blog/show/817).
  - Hardcover와 리더스는 0.5 단위 평점을 씁니다(https://apps.apple.com/us/app/hardcover-app/id1663379893, https://apps.apple.com/KR/app/id1470113337).
- 독서 기록(다시 읽기)
  - StoryGraph는 지난 회차 날짜를 메뉴의 "View/Edit Read History"에서 넣고 고칩니다(위 freshdesk 문서).
  - StoryGraph 사용자 요청 게시판에는 책 화면이 "read N times"와 최근 회차만 보여 주니 이전 회차도 보여 달라는 요청이 있습니다(https://roadmap.thestorygraph.com/requests-ideas/posts/re-read-formatting). 요청 글이라 지금 화면이 그런지는 확인하지 못했습니다.
  - Goodreads는 "Add read date"로 회차를 더합니다(https://bookriot.com/goodreads-hacks/).
- 인용문
  - Hardcover는 인용에 쪽수를 선택적으로 붙여 "p. 245"처럼 보여 주자는 요청을 Journal로 출시했습니다(위 Reader's Journey 링크).
  - 리더스는 쪽 사진에서 쪽수를 읽어 와 밑줄 문장을 책별로 모읍니다(위 리더스 링크).
- 삭제
  - Goodreads는 리뷰 화면의 "remove from my shelves"나 서재 목록의 x로 책을 뺀다는 사용자 답변이 있습니다(https://www.goodreads.com/topic/show/22955227-how-to-remove-a-book-from-my-books?page=1).

## Obsidian과 독서 플러그인

- Obsidian 플러그인 지침은 UI 문구를 sentence case로 쓰고, 인라인 스타일 대신 클래스와 Obsidian CSS 변수를 쓰라고 합니다(https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines).
- 버튼의 `setCta()`는 설명이 "Use it sparingly"입니다. `setDestructive()`와 `ConfirmationModal`은 1.13.0부터 있습니다. 이 저장소의 `node_modules/obsidian/obsidian.d.ts`(1.16.0)에서 확인했고, Armarium의 `minAppVersion`은 1.11.4라서 지금은 두 API를 쓸 수 없습니다.
- 사이드바 뷰 머리의 아이콘 버튼은 `ItemView.addAction(icon, title, callback)`으로 만들고 title이 툴팁이 됩니다(같은 `obsidian.d.ts`). 아이콘은 Lucide 이름을 `setIcon`으로 붙입니다(https://docs.obsidian.md/Plugins/User+interface/Icons).
- 속성 하나는 이름과 값 두 입력칸으로 된 한 줄입니다(https://obsidian.md/help/properties). 테마 변수에 `--metadata-label-width`가 있어 이름 칸을 고정 폭으로 둡니다(https://docs.obsidian.md/Reference/CSS+variables/Editor/Properties).
- 독서 플러그인
  - weph의 Bookshelf는 Library 뷰에서 책을 누르면 Book Details 모달이 열리고 진행률을 여기서 갱신합니다. Cmd나 Ctrl을 누른 채 누르면 노트를 엽니다(https://weph.github.io/obsidian-bookshelf/views).
  - livres는 한 번 누르면 책을 꺼내 표지를 보여 주고, 다시 누르면 책 페이지를 엽니다. 진행률, 평점, 인용 기능은 없습니다(https://github.com/kellygrass/livres).
  - Book Search와 Media DB는 노트를 만든 뒤 따로 상세 화면을 두지 않습니다(https://github.com/anpigon/obsidian-book-search-plugin, https://github.com/mProjectsCode/obsidian-media-db-plugin).
- Tasks 플러그인의 편집 모달은 상태를 Done으로 바꾸면 완료일을 자동으로 채웁니다(https://publish.obsidian.md/tasks/Editing/Create+or+edit+Task). Armarium의 독서 상태 명령이 날짜를 함께 바꾸는 방식과 같습니다.

## 인스펙터와 측면 패널 지침

- Apple HIG는 인스펙터가 "displays the details of the currently selected item, automatically updating its contents when the item changes"라고 정의하고, 패널에는 "Prefer simple adjustment controls"라고 합니다. 글자를 입력하는 컨트롤은 되도록 피하라고 덧붙입니다(https://developer.apple.com/design/human-interface-guidelines/panels).
- Apple HIG의 사이드바 지침은 "Avoid putting critical information or actions at the bottom of a sidebar"라고 하고, 사람들이 창을 옮기다 아래쪽을 가리는 일이 많다는 이유를 듭니다(https://developer.apple.com/design/human-interface-guidelines/sidebars). 이 지침은 앱의 영역 사이를 오가는 내비게이션 사이드바를 다룹니다. 상세 패널에 적용하는 것은 추론입니다.
- Apple HIG의 공개 컨트롤 지침은 자주 쓰는 컨트롤을 위에 늘 보이게 두고 고급 기능은 기본으로 숨기라고 합니다(https://developer.apple.com/design/human-interface-guidelines/disclosure-controls).
- Fluent 2의 Drawer는 머리에 제목과 최상위 빠른 동작을 두고, 입력이 있는 Drawer는 닫을 때 작업을 잃을 수 있으면 알리라고 합니다(https://fluent2.microsoft.design/components/web/react/core/drawer/usage).
- GitHub Primer는 텍스트 입력 같은 선언형 컨트롤은 명시적으로 저장하고("Users expect to set a value and then submit"), 토글과 세그먼트 컨트롤 같은 명령형 컨트롤은 바로 저장하라고 합니다. 한 폼 안에서 두 방식을 섞지 말라고 합니다(https://primer.style/ui-patterns/saving).
- NN/g는 확정 동작과 파괴적 동작을 멀리 떼어 두고, 파괴적 동작을 조금 누르기 어렵게 만들어도 된다고 합니다(https://www.nngroup.com/articles/proximity-consequential-options/).
- NN/g는 내용이 적거나 사용자가 대부분의 내용을 봐야 하면 아코디언을 쓰지 말고, 꼭 필요한 정보를 접힌 영역에 숨기지 말라고 합니다(https://www.nngroup.com/articles/accordions-on-desktop/).
- Zotero 7은 항목 패널의 가로 탭을 접을 수 있는 세로 절과 옆 내비게이션으로 바꿨고, Info 절을 접어도 머리는 남깁니다(https://www.zotero.org/blog/zotero-7/).
- Todoist의 작업 화면은 속성을 사용 빈도순으로 놓고, 삭제는 오른쪽 위 메뉴 안에 둡니다(https://www.todoist.com/inspiration/todoist-new-task-view, https://www.todoist.com/help/todoist/features/use-the-task-view-to-manage-tasks-in-todoist-eDeRDO0C).
- Things 3은 태그, 체크리스트, 날짜 필드를 필요할 때까지 접어 둡니다(https://culturedcode.com/things/features/).

## 수정안

![수정안 목업: 읽는 중, 다 읽음, 편집 중, 읽고 싶음, 선반 아래 배치](assets/detail-panel-proposal.png)

목업은 `assets/detail-panel-proposal.html`을 헤드리스 Chrome으로 찍은 정적 HTML입니다. Svelte 컴포넌트가 아니고, 색과 크기는 `preview/index.html`의 Obsidian 라이트 테마 변수 값을 그대로 씁니다. 윗줄 네 개는 책장 옆 기본 폭 280px이고, 아랫줄은 화면이 좁을 때 선반 아래에 붙는 배치를 600px로 그린 것입니다. 목업에 넣은 스크립트로 독서 상태 묶음과 버튼 줄 안의 요소가 묶음 밖으로 넘치지 않는지 재서 다섯 경우 모두 넘침이 없음을 확인했습니다. 실제 Obsidian 버튼은 안쪽 여백이 더 커서 개발용 볼트에서 다시 확인해야 합니다.

항목마다 고치려는 관찰과 근거가 된 조사 결과를 함께 적었습니다.

### A. 지금 있는 데이터와 동작만으로 바꾸는 것

1. 독서 상태 묶음
   - 독서 상태, 지금 회차의 날짜, 진행률, 평점, 상태 명령 버튼을 머리 바로 아래 옅은 배경의 한 묶음에 모읍니다.
   - 고치는 관찰: 상태와 상태를 바꾸는 버튼이 떨어져 있음
   - 근거: Apple HIG의 자주 쓰는 컨트롤을 위에 늘 보이게 두라는 공개 컨트롤 지침, 사이드바 아래쪽에 중요한 동작을 두지 말라는 지침(상세 패널에 적용하는 것은 추론)
   - 평점은 다 읽음이나 중단일 때 이 묶음 안에 둡니다. StoryGraph가 읽음 표시 직후 리뷰를 제안하듯, 다 읽은 책에서 이어서 할 일을 상태 옆에 둡니다.
2. 강조 버튼을 다음 독서 상태 명령으로 옮김
   - 읽고 싶음은 "읽기 시작", 읽는 중은 "다 읽음으로 표시"만 한 줄 전체의 강조 버튼으로 두고, 나머지 명령은 그 아래 글자 버튼으로 둡니다. 다 읽음과 중단의 "다시 읽기 시작"은 자주 누르지 않으므로 강조하지 않습니다.
   - 근거: `setCta()`의 "Use it sparingly"
   - `READING_ACTION_FROM`은 읽고 싶음에서 다 읽음과 중단도 허용하므로 읽고 싶음 묶음에는 글자 버튼이 두 개 붙습니다. 280px에서는 두 글자 버튼이 한 줄에 들어가지 않아 줄을 바꿉니다.
3. "책 노트 열기"를 제목 오른쪽 아이콘 버튼으로 옮김
   - Lucide `file-text` 아이콘에 "책 노트 열기" 툴팁을 붙입니다.
   - 근거: `ItemView.addAction` 관례, Fluent 2 Drawer의 머리에 빠른 동작을 두는 지침
   - 툴팁은 1d8b592에서 정한 원칙(화면에 이미 보이는 이름을 aria-label로 다시 띄우지 않음)과 어긋나지 않습니다. 아이콘 버튼에는 보이는 글자가 없어서 이름이 필요합니다.
4. 지난 독서 기록 접기
   - 지금 회차의 날짜는 상태 줄 오른쪽에 둡니다. 날짜 형식은 지금처럼 `formatReadingRecord`가 만드는 "2026-11-01 ~", "2024-03-01 ~ 2024-04-10"을 그대로 씁니다. 해가 바뀌어도 길이가 같고, 280px에서 "다 읽음"과 한 줄에 들어갑니다.
   - 지난 회차는 "지난 독서 기록 2"를 눌러 펼치는 목록으로 둡니다.
   - 근거: Apple HIG의 자주 쓰지 않는 내용을 접어 두라는 공개 컨트롤 지침, StoryGraph가 지난 회차를 메뉴 안에서 다루는 방식
   - 접는 곳은 여기 한 곳뿐입니다. NN/g 지침대로 리뷰와 인용문 같은 주 내용은 접지 않습니다.
5. 리뷰를 읽는 모양과 고치는 모양으로 나눔
   - 저장한 리뷰는 본문 글자로 보여 주고, 절 제목 오른쪽 연필 아이콘을 누르면 입력란으로 바뀝니다. 본문을 눌러도 열리게 하면 리뷰를 읽다가 글자를 고르려고 누를 때도 입력란이 열려서 연필 아이콘으로만 엽니다.
   - 리뷰가 없으면 점선 테두리의 "리뷰 쓰기" 자리를 하나만 둡니다.
   - 고치는 동안에는 "저장하지 않음" 표시와 취소, 저장 버튼을 보여 줍니다. 저장은 지금처럼 명시적으로 합니다.
   - 근거: Primer의 텍스트 입력은 명시적으로 저장하라는 지침, Fluent 2의 저장하지 않은 작업을 알리라는 지침
6. 인용문 추가 양식 접기
   - 목록을 먼저 보여 주고 추가 양식은 절 제목의 + 버튼이나 "옮겨 적을 문장 추가" 자리를 눌렀을 때만 엽니다.
   - 쪽수는 인용문 오른쪽에 작게 붙여 목록 높이를 줄이고, 절 제목에 인용문 개수를 붙입니다.
7. 초안과 Esc는 지금 동작을 지킴
   - 55f5af7부터 `DetailDrafts`가 저장하지 않은 리뷰와 인용문을 책 경로별로 기억합니다. A5와 A6에서 입력란이 접히는 모양이 생기므로, 그 책의 초안이 남아 있으면 패널을 다시 그릴 때 해당 절을 고치는 모양으로 열고 초안을 채웁니다. 이렇게 해야 좁은 화면에서 패널을 다시 그려도 쓰던 글이 보입니다.
   - Esc는 지금처럼 입력란 안에서 눌러도 꺼낸 책을 돌려놓습니다. 초안은 `DetailDrafts`에 남아서 같은 책을 다시 꺼내면 고치는 모양으로 다시 열립니다. Esc로 편집만 취소하게 바꾸면 쓰던 글을 버리는 키가 하나 더 생기므로 바꾸지 않습니다(추론).
8. 구분선 줄이기
   - 머리, 독서 상태 묶음, 속성 행, 리뷰, 인용문 사이를 구분선 대신 24px 간격과 절 제목으로 나누고, 구분선은 책 삭제 위에만 남깁니다.
   - 카테고리와 태그는 Obsidian Properties처럼 고정 폭 라벨과 값으로 된 행으로 둡니다.
9. 책 삭제는 지금 자리에 둠
   - 0edad36에서 정한 대로 맨 아래 오른쪽의 빨간 글자 버튼으로 두고, 구분선으로 나머지 동작과 떼어 둡니다.
   - 근거: NN/g의 파괴적 동작은 멀리 떼어 둔다는 지침
   - 머리의 ⋯ 메뉴(`MenuItem.setWarning(true)`)로 옮기는 방법도 있지만, 패널에 다른 메뉴 항목이 없어 메뉴에 삭제만 들어갑니다. 그러면 메뉴를 여는 단계만 늘어납니다(추론).

### B. 새 동작이 필요하거나 컴포넌트를 더 고쳐야 하는 것

1. 패널에서 현재 쪽수 기록
   - 진행률 오른쪽 "쪽수 기록"을 누르면 그 자리에 쪽수 입력란이 열리고, 저장하면 진행률이 바뀝니다.
   - 고치는 관찰: 진행률을 보고 있어도 패널에서 고칠 수 없음
   - 근거: Hardcover Journal의 원래 요청(팝업을 떠나지 않고 진행률 갱신), weph Bookshelf의 상세 모달에서 진행률 갱신, Fable의 번거로운 흐름에 대한 불만
   - 쪽수를 저장하는 핵심 기능(`CurrentPageModal`이 쓰는 기능)은 이미 있습니다. 다만 `BookDetailActions` 인터페이스에 저장 동작을 하나 더해야 해서 승인이 필요합니다.
   - 입력란에 지금 쪽수를 미리 채우거나 "120 / 300쪽"처럼 보여 주려면 `ShelfBook`에도 현재 쪽수와 전체 쪽수를 더해야 합니다. 지금 `ShelfBook`에는 두 값을 나눈 `progress`만 있습니다.
   - Apple HIG는 패널에서 글자 입력을 피하라고 하지만, 쪽수는 슬라이더로 맞추기 어려운 정수라서 숫자 입력란을 씁니다(추론).
2. 평점 지우기를 덜 눈에 띄게
   - 지금 "지우기" 버튼은 별 옆에 테두리 있는 버튼으로 늘 보입니다. 별에 마우스를 올렸을 때만 보이는 × 아이콘으로 바꾸는 안입니다.
   - 인터페이스는 바뀌지 않고 `RatingStars.svelte`만 고치면 됩니다. 다만 키보드 사용자도 지우기를 찾을 수 있도록 초점 순서를 다시 정해야 해서 A안과 따로 둡니다.

### C. 권하지 않는 것

- 패널에 표지 넣기
  - 독서 앱과 Bases 카드는 표지를 상세 화면 위쪽에 둡니다. 하지만 Armarium은 꺼낸 책이 패널 바로 옆에서 표지를 보여 주므로 같은 표지를 한 번 더 그리지 않는 편이 낫습니다.
- 모든 절을 접는 아코디언
  - Zotero 7처럼 절을 접으면 긴 패널에서 원하는 절로 빨리 갈 수 있습니다. 하지만 Armarium 패널은 절이 네 개뿐이고 NN/g는 내용이 적으면 아코디언을 피하라고 합니다.
- 리뷰 자동 저장
  - 자동 저장하면 저장 버튼이 사라져 패널이 가벼워집니다. 하지만 Primer는 텍스트 입력에 명시적 저장을 권하고, 지금 초안 보존(`DetailDrafts`)이 명시적 저장을 전제로 만들어져 있습니다.
- `ConfirmationModal`과 `setDestructive()`로 삭제 확인 바꾸기
  - `minAppVersion`을 1.13.0 이상으로 올려야 합니다. 지금의 `DeleteBookModal`로 충분합니다.

### 목업 검사 결과

`impeccable detect`로 목업을 검사하니 글자 대비 경고가 세 가지 나왔습니다.

- 강조 버튼의 흰 글자와 강조색 배경: 4.3:1
- 태그 글자와 태그 배경: 3.8:1
- 책 삭제의 빨간 글자와 흰 배경: 4.2:1

세 가지 모두 `--interactive-accent`, `--tag-color`, `--text-error` 같은 Obsidian 테마 변수에서 나온 값이고, 지금 패널도 같은 변수를 씁니다. 목업에서 새로 만든 "쪽수 기록" 링크는 강조색 글자가 3.9:1이라 본문색 밑줄 글자로 바꿨습니다. 그 밖의 흐린 글자(쪽수, 빈 값, 자리표시)는 `--text-faint`(#ababab) 대신 `--text-muted`를 씁니다.

## 정한 것 (2026-12-15)

- A안을 한 번에 구현했습니다(A1~A9).
- B1은 `BookDetailActions`에 `onSaveCurrentPage`만 더했습니다. `ShelfBook`은 바꾸지 않았으므로 입력란을 지금 쪽수로 미리 채우지 않습니다. 책 노트에 책의 쪽수가 없으면 쪽수를 저장해도 진행률을 계산하지 못해 "진행률 없음"으로 남습니다.
- 독서 상태 묶음에 옅은 배경 상자를 씁니다. 라이트와 다크 테마에서 상자가 보이는지는 개발용 볼트에서 확인해야 합니다(`TODO.md`).
- B2(평점 지우기 버튼)는 정하지 않아 `TODO.md`에 남겼습니다.
- 수정안과 다르게 구현한 것
  - 아이콘은 `setIcon` 대신 Lucide 경로를 옮긴 `Icon.svelte`로 그립니다. 미리보기 빌드에는 `obsidian` 모듈이 없기 때문입니다.
  - 입력란을 닫으면 다시 나타난 버튼으로 초점을 옮깁니다. 초점이 패널 밖으로 빠지면 Esc로 꺼낸 책을 돌려놓지 못하기 때문입니다.
  - 방금 저장한 리뷰와 방금 추가한 인용문은 책장이 책 노트를 다시 읽을 때까지 패널이 먼저 보여 줍니다. 책장은 300ms 늦게 다시 그려져서 그사이 이전 리뷰나 빈 목록이 보이기 때문입니다.
