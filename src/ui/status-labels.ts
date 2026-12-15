import type { ReadingAction, ReadingStatus } from "../core/armarium";

/** 화면에 보이는 독서 상태 이름. 저장 값은 GLOSSARY.md의 독서 상태를 따른다. */
export const STATUS_LABELS: Record<ReadingStatus, string> = {
	"want-to-read": "읽고 싶음",
	reading: "읽는 중",
	finished: "다 읽음",
	abandoned: "중단",
};

/** 명령 목록과 상세 패널 버튼에 같이 쓰는 독서 상태 명령 이름. 키 순서가 버튼 순서다. */
export const READING_ACTION_LABELS: Record<ReadingAction, string> = {
	"start-reading": "읽기 시작",
	finish: "다 읽음으로 표시",
	abandon: "중단으로 표시",
	"start-rereading": "다시 읽기 시작",
};
