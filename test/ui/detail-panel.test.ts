import { describe, expect, it } from "vitest";
import { readingActionsOf, splitReadings } from "../../src/ui/detail-panel";

// 상세 패널은 독서 상태 묶음에서 다음에 할 명령 하나만 강조하고 나머지 명령은 그 아래 글자 버튼으로 둔다.
describe("상세 패널의 독서 상태 명령", () => {
	it("읽고 싶음은 읽기 시작을 강조하고 구매함, 다 읽음, 중단을 나머지로 둔다", () => {
		expect(readingActionsOf("want-to-read")).toEqual({
			primary: "start-reading",
			others: ["purchase", "finish", "abandon"],
		});
	});

	it("구매함은 읽기 시작을 강조하고 다 읽음과 중단을 나머지로 둔다", () => {
		expect(readingActionsOf("purchased")).toEqual({ primary: "start-reading", others: ["finish", "abandon"] });
	});

	it("읽는 중은 다 읽음을 강조하고 중단을 나머지로 둔다", () => {
		expect(readingActionsOf("reading")).toEqual({ primary: "finish", others: ["abandon"] });
	});

	it("다 읽음과 중단은 강조하는 명령 없이 다시 읽기 시작만 둔다", () => {
		expect(readingActionsOf("finished")).toEqual({ others: ["start-rereading"] });
		expect(readingActionsOf("abandoned")).toEqual({ others: ["start-rereading"] });
	});
});

// 지금 회차는 독서 상태 옆에 붙이고 지난 회차만 접어 둔다.
describe("상세 패널의 독서 기록", () => {
	const PAST = { startDate: "2019-03-02", endDate: "2019-04-20" };

	it("읽는 중, 다 읽음, 중단은 마지막 기록이 지금 회차다", () => {
		const now = { startDate: "2026-11-01" };

		expect(splitReadings([PAST, now], "reading")).toEqual({ current: now, past: [PAST] });
		expect(splitReadings([now], "finished")).toEqual({ current: now, past: [] });
	});

	it("읽고 싶음은 지금 회차가 없어 모든 기록이 지난 회차다", () => {
		expect(splitReadings([PAST], "want-to-read")).toEqual({ past: [PAST] });
	});

	it("날짜가 없는 지금 회차는 보여 줄 것이 없어 두지 않는다", () => {
		expect(splitReadings([PAST, {}], "reading")).toEqual({ past: [PAST] });
	});
});
