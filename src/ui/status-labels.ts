import type { ReadingAction, ReadingStatus, Shelf, ShelfBasis } from "../core/armarium";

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

/** 책장의 선반 기준 선택지 이름. 키 순서가 선택지 순서다. */
export const SHELF_BASIS_LABELS: Record<ShelfBasis, string> = {
	status: "독서 상태",
	category: "카테고리",
	tag: "태그",
};

/** 선반 위에 보이는 이름. 이름 없는 카테고리 선반은 미분류, 이름 없는 태그 선반은 태그 없음이다. */
export function shelfLabel(shelf: Shelf): string {
	switch (shelf.basis) {
		case "status":
			return STATUS_LABELS[shelf.status];
		case "category":
			return shelf.category ?? "미분류";
		case "tag":
			return shelf.tag === null ? "태그 없음" : `#${shelf.tag}`;
	}
}
