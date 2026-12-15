import type { ReadingStatus } from "../core/armarium";

/** 화면에 보이는 독서 상태 이름. 저장 값은 GLOSSARY.md의 독서 상태를 따른다. */
export const STATUS_LABELS: Record<ReadingStatus, string> = {
	"want-to-read": "읽고 싶음",
	reading: "읽는 중",
	finished: "다 읽음",
	abandoned: "중단",
};
