/** 상세 패널을 책장 옆에 둘 때 선반 영역이 차지하는 최소 폭. Bookshelf.svelte가 --shelves-min-width로 CSS에 넘긴다. */
export const SHELVES_MIN_WIDTH_PX = 360;
/**
 * 책장 옆에 놓인 상세 패널의 기본 바깥 폭이자 가장 좁은 폭. 여백을 포함한다. Bookshelf.svelte가 detailWidthPx로
 * 정한 폭을 --detail-width로 CSS에 넘기고 패널이 border-box로 그 폭을 지킨다.
 */
export const DETAIL_PANEL_WIDTH_PX = 280;

/** side: 책장 오른쪽. below-shelf: 꺼낸 책이 놓인 선반 바로 아래. */
export type DetailPlacement = "side" | "below-shelf";

/**
 * 책장 화면의 폭으로 상세 패널 자리를 정한다. 선반과 패널이 나란히 들어가지 않는 좁은 화면에서 패널을 모든 선반
 * 아래에 두면 책을 눌러도 패널이 화면 밖에 생기므로, 꺼낸 책의 선반 바로 아래에 둔다.
 */
export function detailPlacement(layoutWidthPx: number): DetailPlacement {
	return layoutWidthPx >= SHELVES_MIN_WIDTH_PX + DETAIL_PANEL_WIDTH_PX ? "side" : "below-shelf";
}

/**
 * 책장 옆 패널의 실제 폭. 사용자가 끌어 정한 폭을 쓰되 기본 폭보다 좁히지 않고, 선반이 최소 폭 아래로 줄지 않는 만큼만
 * 넓힌다. 배치는 기본 폭으로 정하므로 패널을 넓혀도 선반 아래로 내려가는 경계가 바뀌지 않는다.
 */
export function detailWidthPx(storedPx: number, layoutWidthPx: number): number {
	const widest = layoutWidthPx - SHELVES_MIN_WIDTH_PX;
	return Math.max(DETAIL_PANEL_WIDTH_PX, Math.min(storedPx, widest));
}

/** 설정 파일에서 읽은 패널 폭. 손으로 고쳐 숫자가 아니게 된 값은 기본 폭으로 돌린다. */
export function storedDetailWidth(value: unknown): number {
	return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : DETAIL_PANEL_WIDTH_PX;
}

/** 화면에서 가로로 차지하는 범위. */
interface HorizontalRange {
	left: number;
	right: number;
}

/**
 * 선반에서 꺼낸 책이 양옆 여백까지 보이도록 가로 스크롤을 옮길 거리. 이미 보이면 0이다. 책이 선반보다 넓으면 양쪽을
 * 다 맞출 수 없으므로 왼쪽 끝을 맞춘다.
 */
export function revealShiftPx(row: HorizontalRange, book: HorizontalRange, marginPx: number): number {
	const fromLeft = book.left - marginPx - row.left;
	const fromRight = book.right + marginPx - row.right;
	if (fromLeft < 0) return fromLeft;
	return fromRight > 0 ? Math.min(fromRight, fromLeft) : 0;
}
