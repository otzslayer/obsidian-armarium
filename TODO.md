# TODO

- [ ] YES24 API 키를 받은 뒤 국내도서 두 번째 단계 분류 값이 웹사이트 분류 목록과 같은지 확인하기
- [ ] YES24 외국도서에도 책등 이미지가 얼마나 있는지 확인하기
- [ ] YES24 이용 약관이 책등 이미지 주소의 사용을 허용하는지 확인하기
- [ ] 국내도서 두 번째 단계를 바탕으로 기본 카테고리 목록 초안 만들기
- [ ] BRAT 설치용 GitHub 릴리스 만들기 (`main.js`, `manifest.json`을 첨부하고 태그는 `manifest.json`의 버전과 같게)
- [ ] 개발용 볼트에서 "책 직접 등록" 명령과 등록 창을 눈으로 확인하기
  - 개발용 볼트는 실제 볼트와 따로 두는 시험용 볼트임 (`~/workspaces/armarium-dev-vault`)
    - 빈 폴더를 Obsidian에서 "폴더를 볼트로 열기"로 열면 만들어짐
    - 설정 → 커뮤니티 플러그인에서 제한 모드를 꺼야 함
  - 배포 명령: `npm run build && ARMARIUM_VAULT=~/workspaces/armarium-dev-vault npm run deploy:dev`
    - 환경변수는 `deploy:dev` 앞에 붙여야 함. `ARMARIUM_VAULT=... npm run build && ...`처럼 쓰면 `build`에만 넘어감
  - 배포한 뒤 커뮤니티 플러그인 목록에서 Armarium을 켬
  - 확인할 것
    - 명령 팔레트에 "책 직접 등록"이 보이는지
    - 같은 ISBN을 다시 등록하면 알림이 뜨는지
    - 책 노트 원문에서 닫는 `---`가 따로 한 줄에 있는지
    - ISBN이 문자열로 남는지
    - 속성 패널에서 날짜가 날짜로 보이는지
