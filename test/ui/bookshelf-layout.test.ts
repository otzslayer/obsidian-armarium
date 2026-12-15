import { describe, expect, it } from "vitest";
import { detailPlacement } from "../../src/ui/bookshelf-layout";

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
