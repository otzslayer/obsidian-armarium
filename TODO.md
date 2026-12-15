# TODO

- [ ] BRAT 설치용 첫 GitHub 릴리스 만들기
  - `manifest.json`의 버전과 같은 이름의 태그(예: `0.1.0`)를 push하면 CI가 `main.js`, `manifest.json`을 첨부한 릴리스를 만듦
- [x] 실제 Claude Messages API 응답을 `test/fixtures/claude/`에 저장하고 `test/claude/anthropic-claude.test.ts`가 그 파일을 읽게 하기
  - 카테고리 응답과 태그 응답을 하나씩 저장함. 키나 계정 정보가 응답에 없는지 확인하고 넣음
  - 지금 어댑터 시험은 손으로 만든 응답을 써서 응답 모양이나 `anthropic-version` 헤더가 틀려도 통과함
  - #8을 개발용 볼트에서 확인할 때 응답을 남기지 못해 따로 남김
  - 어댑터가 만든 요청 그대로 `claude-haiku-5-5`에 보내 두 번 모두 200, `end_turn`을 받음 (2026-12-15). `anthropic-version: 2026-10-21`과 `output_config.format`을 실제 API가 받아들임
  - 응답 본문만 저장했고 키, 조직 ID, 계정 정보는 없음. 생각 블록 없이 텍스트 블록 하나만 옴
