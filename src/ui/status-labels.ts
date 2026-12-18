import type { FavoriteShelf, ReadingAction, ReadingStatus, Shelf, ShelfBasis } from "../core/armarium";

/** 화면에 보이는 독서 상태 이름. 저장 값은 GLOSSARY.md의 독서 상태를 따른다. */
export const STATUS_LABELS: Record<ReadingStatus, string> = {
	"want-to-read": "읽고 싶음",
	purchased: "구매함",
	reading: "읽는 중",
	finished: "다 읽음",
	abandoned: "중단",
};

/** 명령 목록과 상세 패널 버튼에 같이 쓰는 독서 상태 명령 이름. 키 순서가 버튼 순서다. */
export const READING_ACTION_LABELS: Record<ReadingAction, string> = {
	purchase: "구매함",
	"start-reading": "읽기 시작",
	finish: "다 읽음으로 표시",
	abandon: "중단으로 표시",
	"start-rereading": "다시 읽기 시작",
};

/** 읽는 중인 책의 진행률(0~1)을 "40% 읽음"처럼 쓴다. 상세 패널과 책 버튼 이름이 같이 쓴다. */
export function progressLabel(progress: number): string {
	return `${Math.round(progress * 100)}% 읽음`;
}

/** 책장의 선반 기준 선택지 이름. 키 순서가 선택지 순서다. */
export const SHELF_BASIS_LABELS: Record<ShelfBasis, string> = {
	status: "독서 상태",
	category: "카테고리",
	tag: "태그",
};

/** 선반 위에 보이는 이름. 이름 없는 카테고리 선반은 미분류, 이름 없는 태그 선반은 태그 없음이다. */
export function shelfLabel(shelf: FavoriteShelf | Shelf): string {
	switch (shelf.basis) {
		case "favorite":
			return "즐겨찾기";
		case "status":
			return STATUS_LABELS[shelf.status];
		case "category":
			return shelf.category ?? "미분류";
		case "tag":
			return shelf.tag === null ? "태그 없음" : `#${shelf.tag}`;
	}
}
