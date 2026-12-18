# Changelog

Armarium의 버전별 변경 사항을 기록합니다. 양식은 [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/)를 따르고 버전 번호는 [유의적 버전](https://semver.org/lang/ko/)을 따릅니다. 1.0.0 이전의 변경 사항은 [릴리스 목록](https://github.com/otzslayer/obsidian-armarium/releases)에서 볼 수 있습니다.

## [1.0.0] - 2026-12-18

이제 Claude뿐 아니라 OpenAI와 Gemini로도 카테고리와 태그를 만들 수 있습니다. 0.9.1에서 Claude를 쓰던 사용자는 설정을 바꾸지 않아도 기존 키와 모델을 그대로 쓸 수 있습니다.

### 추가

- **OpenAI와 Gemini 지원**: 설정의 **AI 서비스**에서 Claude, OpenAI, Gemini 가운데 하나를 고르고 그 서비스의 API 키를 넣으면 됩니다. 모델 칸을 비워 두면 Armarium이 OpenAI에서는 `gpt-6-luna`를, Gemini에서는 `gemini-3.5-flash-lite`를 씁니다.
- **개인정보 안내**: README에 서비스별로 책 정보를 어떻게 다루는지 적었습니다. Armarium은 OpenAI와 Gemini에 응답을 저장하지 말라고 요청합니다. 다만 Gemini를 무료 등급으로 쓰면 Armarium이 보낸 내용을 Google이 제품 개선에 사용합니다.

### 변경

- **설정 화면**: Claude API 키와 모델을 넣던 칸에는 이제 **AI 서비스**에서 고른 서비스의 키와 모델이 나타납니다. 여러 서비스의 키를 저장해 두어도 Armarium은 고른 서비스에만 책 정보를 보냅니다. 그 서비스를 호출하다가 실패해도 다른 서비스로 책 정보를 보내지 않습니다.

[1.0.0]: https://github.com/otzslayer/obsidian-armarium/compare/0.9.1...1.0.0
