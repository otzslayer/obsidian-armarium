import { beforeEach, describe, expect, it } from "vitest";
import { type Armarium, formatReadingRecord, type ShelfBook } from "../../src/core/armarium";
import type { Frontmatter } from "../../src/core/vault-port";
import { testArmarium } from "../fakes/armarium";
import { MemoryVault } from "../fakes/memory-vault";

// 책장에서 책을 꺼내면 상세 패널이 선반 목록의 책 값을 그대로 보여 준다(#10).
describe("상세 패널에 보일 책 정보", () => {
	let vault: MemoryVault;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		armarium = testArmarium({ vault });
	});

	async function bookOf(frontmatter: Frontmatter): Promise<ShelfBook> {
		await vault.createNote("armarium/책.md", { title: "책", ...frontmatter }, "## 인용\n");
		return (await armarium.listShelves()).flatMap((shelf) => shelf.books)[0];
	}

	it("번역자, 원제, 카테고리, 태그, 독서 상태를 돌려준다", async () => {
		const book = await bookOf({
			status: "finished",
			author: ["유발 하라리"],
			translator: ["조현욱"],
			original_title: "Sapiens",
			category: "역사",
			tags: ["human-evolution", "history"],
		});

		expect(book).toMatchObject({
			status: "finished",
			authors: ["유발 하라리"],
			translators: ["조현욱"],
			originalTitle: "Sapiens",
			category: "역사",
			tags: ["human-evolution", "history"],
		});
	});

	it("같은 태그가 두 번 적힌 책 노트는 태그를 한 번씩만 돌려주고 책 노트는 그대로 둔다", async () => {
		const book = await bookOf({ status: "reading", tags: ["history", "war", "history"] });

		expect(book.tags).toEqual(["history", "war"]);
		expect(vault.note("armarium/책.md")?.frontmatter.tags).toEqual(["history", "war", "history"]);
	});

	it("비어 있는 번역자, 원제, 카테고리, 태그는 돌려주지 않는다", async () => {
		const book = await bookOf({ status: "reading", translator: [" "], original_title: "", category: null, tags: [] });

		expect(book).not.toHaveProperty("translators");
		expect(book).not.toHaveProperty("originalTitle");
		expect(book).not.toHaveProperty("category");
		expect(book).not.toHaveProperty("tags");
	});

	it("독서 기록은 past_readings의 지난 회차 다음에 지금 회차를 놓는다", async () => {
		const book = await bookOf({
			status: "finished",
			past_readings: ["2023-01-01 ~ 2023-02-10", "~ 2024-05-01", "2025-03-01 ~"],
			start_date: "2026-11-01",
			end_date: new Date("2026-12-01"),
		});

		expect(book.readings).toEqual([
			{ startDate: "2023-01-01", endDate: "2023-02-10" },
			{ endDate: "2024-05-01" },
			{ startDate: "2025-03-01" },
			{ startDate: "2026-11-01", endDate: "2026-12-01" },
		]);
	});

	it("읽는 중인 책의 지금 회차에는 시작일만 있고 날짜 없이 등록한 책의 지금 회차는 비어 있다", async () => {
		expect((await bookOf({ status: "reading", start_date: "2026-11-01" })).readings).toEqual([
			{ startDate: "2026-11-01" },
		]);
		vault = new MemoryVault();
		armarium = testArmarium({ vault });
		expect((await bookOf({ status: "abandoned" })).readings).toEqual([{}]);
	});

	it.each(["want-to-read", "purchased"])("%s인 책은 지금 회차가 없다", async (status) => {
		const book = await bookOf({ status, past_readings: ["2023-01-01 ~ 2023-02-10"] });

		expect(book.readings).toEqual([{ startDate: "2023-01-01", endDate: "2023-02-10" }]);
	});

	it("past_readings에서 날짜 형식이 아닌 항목은 버린다", async () => {
		const book = await bookOf({ status: "reading", past_readings: ["언젠가", "2023-1-1 ~ 2023-02-10", null] });

		expect(book.readings).toEqual([{}]);
	});

	it("날짜 없이 끝낸 회차를 다시 읽어 남은 ~ 항목은 날짜가 빈 회차로 돌려준다", async () => {
		const book = await bookOf({ status: "reading", past_readings: ["~"] });

		expect(book.readings).toEqual([{}, {}]);
	});
});

describe("독서 기록 한 줄 표기", () => {
	it.each([
		[{ startDate: "2023-01-01", endDate: "2023-02-10" }, "2023-01-01 ~ 2023-02-10"],
		[{ endDate: "2023-02-10" }, "~ 2023-02-10"],
		[{ startDate: "2023-01-01" }, "2023-01-01 ~"],
		[{}, "~"],
	])("%o → %s", (record, expected) => {
		expect(formatReadingRecord(record)).toBe(expected);
	});
});
