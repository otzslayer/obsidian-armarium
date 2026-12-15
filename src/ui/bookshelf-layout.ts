/** 상세 패널을 책장 옆에 둘 때 선반 영역이 차지하는 최소 폭. Bookshelf.svelte가 --shelves-min-width로 CSS에 넘긴다. */
export const SHELVES_MIN_WIDTH_PX = 360;
/**
 * 책장 옆에 놓인 상세 패널의 바깥 폭. 여백과 테두리를 포함한다. Bookshelf.svelte가 --detail-width로 CSS에 넘기고
 * 패널이 border-box로 이 폭을 지킨다.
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
