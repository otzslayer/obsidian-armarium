import { describe, expect, it } from "vitest";
import {
	DETAIL_PANEL_WIDTH_PX,
	detailPlacement,
	detailWidthPx,
	storedDetailWidth,
} from "../../src/ui/bookshelf-layout";

// 넓은 화면에서는 선반(최소 360px) 옆에 상세 패널(여백과 테두리를 포함해 280px)을 둔다. 둘이 나란히 들어가지 않는 폭부터는
// 패널을 모든 선반 아래로 밀어내지 않고 꺼낸 책이 놓인 선반 바로 아래에 둔다(#14).
describe("상세 패널 배치", () => {
	it("선반과 패널이 나란히 들어가는 폭에서는 패널을 책장 옆에 둔다", () => {
		expect(detailPlacement(640)).toBe("side");
		expect(detailPlacement(1400)).toBe("side");
	});

	it("휴대폰처럼 좁은 폭에서는 패널을 꺼낸 책의 선반 아래에 둔다", () => {
		expect(detailPlacement(639)).toBe("below-shelf");
		expect(detailPlacement(390)).toBe("below-shelf");
	});
});

// 책장 옆 패널은 왼쪽 테두리를 끌어 넓힐 수 있다. 기본 폭보다 좁히지 않고, 선반이 최소 폭 아래로 줄지 않는 만큼만 넓힌다.
describe("상세 패널 폭", () => {
	it("넓은 화면에서는 저장한 폭을 그대로 쓴다", () => {
		expect(detailWidthPx(420, 1400)).toBe(420);
	});

	it("기본 폭보다 좁게 줄이지 않는다", () => {
		expect(detailWidthPx(200, 1400)).toBe(DETAIL_PANEL_WIDTH_PX);
	});

	it("선반이 최소 폭 아래로 줄어들 만큼 넓히지 않는다", () => {
		expect(detailWidthPx(600, 800)).toBe(440);
	});

	it("배치 경계 폭에서는 기본 폭으로 돌아가 패널이 선반 아래로 내려가지 않는다", () => {
		expect(detailWidthPx(600, 640)).toBe(DETAIL_PANEL_WIDTH_PX);
	});

	it("화면 폭을 아직 모르면 기본 폭을 쓴다", () => {
		expect(detailWidthPx(420, 0)).toBe(DETAIL_PANEL_WIDTH_PX);
	});
});

describe("저장된 상세 패널 폭", () => {
	it("숫자면 정수로 반올림해 쓴다", () => {
		expect(storedDetailWidth(360.4)).toBe(360);
	});

	it("숫자가 아니거나 유한하지 않으면 기본 폭을 쓴다", () => {
		expect(storedDetailWidth(undefined)).toBe(DETAIL_PANEL_WIDTH_PX);
		expect(storedDetailWidth("400")).toBe(DETAIL_PANEL_WIDTH_PX);
		expect(storedDetailWidth(Number.NaN)).toBe(DETAIL_PANEL_WIDTH_PX);
	});
});
