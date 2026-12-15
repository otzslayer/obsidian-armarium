import { beforeEach, describe, expect, it } from "vitest";
import { Armarium } from "../../src/core/armarium";
import type { SourceBook } from "../../src/core/metadata-source";
import { MemorySource } from "../fakes/memory-source";
import { MemoryVault } from "../fakes/memory-vault";

const SAPIENS: SourceBook = {
	source: "yes24",
	sourceId: "23030284",
	title: "사피엔스",
	subtitle: "유인원에서 사이보그까지",
	authors: ["유발 하라리"],
	translators: ["조현욱"],
	publisher: "김영사",
	publishedDate: "2015-11-23",
	isbn: "9788934972464",
	pages: 636,
	originalTitle: "Sapiens: A Brief History of Humankind",
	description: "인류의 역사",
	toc: "1. 별로 중요치 않은 동물\n2. 지식의 나무",
	language: "ko",
	category: "인문",
	coverUrl: "https://image.yes24.com/goods/23030284/L",
	link: "https://www.yes24.com/product/goods/23030284",
};

const CLEAN_ARCHITECTURE: SourceBook = {
	source: "yes24",
	sourceId: "120413897",
	title: "Get Your Hands Dirty on Clean Architecture",
	authors: ["Hombergs, Tom"],
	translators: [],
	publisher: "Packt",
	publishedDate: "2023-07-14",
	language: "en",
	link: "https://www.yes24.com/product/goods/120413897",
};

describe("출처에서 책 검색과 등록", () => {
	let vault: MemoryVault;
	let source: MemorySource;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		source = new MemorySource([SAPIENS, CLEAN_ARCHITECTURE]);
		armarium = new Armarium({ vault, source, today: () => "2026-12-15" });
	});

	it("검색어 앞뒤 공백을 지워 출처에서 검색한다", async () => {
		const results = await armarium.searchBooks("  사피엔스 ");

		expect(source.queries).toEqual(["사피엔스"]);
		expect(results.map((r) => r.sourceId)).toEqual(["23030284"]);
	});

	it("빈 검색어는 출처에 묻지 않고 빈 목록을 돌려준다", async () => {
		expect(await armarium.searchBooks("   ")).toEqual([]);
		expect(source.queries).toEqual([]);
	});

	it("고른 판본의 상세 정보를 책 노트 속성으로 남긴다", async () => {
		const result = await armarium.registerFromSource("23030284", { status: "want-to-read" });

		expect(result).toEqual({ ok: true, path: "armarium/사피엔스.md" });
		expect(vault.note("armarium/사피엔스.md")?.frontmatter).toEqual({
			title: "사피엔스",
			subtitle: "유인원에서 사이보그까지",
			author: ["유발 하라리"],
			translator: ["조현욱"],
			publisher: "김영사",
			published_date: "2015-11-23",
			isbn: "9788934972464",
			pages: 636,
			language: "ko",
			original_title: "Sapiens: A Brief History of Humankind",
			description: "인류의 역사",
			toc: "1. 별로 중요치 않은 동물\n2. 지식의 나무",
			category: "인문",
			yes24_id: "23030284",
			cover: "https://image.yes24.com/goods/23030284/L",
			status: "want-to-read",
			created: "2026-12-15",
		});
	});

	it("YES24 책 노트 본문 끝에 상품 링크가 붙은 출처 표기를 넣는다", async () => {
		await armarium.registerFromSource("23030284", { status: "want-to-read" });

		expect(vault.note("armarium/사피엔스.md")?.body).toBe(
			"## 인용\n\n## 출처\n\n도서 정보 제공: [예스24](https://www.yes24.com/product/goods/23030284)\n",
		);
	});

	it("출처가 주지 않은 값은 속성을 만들지 않는다", async () => {
		await armarium.registerFromSource("120413897", { status: "want-to-read" });

		const fm = vault.note("armarium/Get Your Hands Dirty on Clean Architecture.md")?.frontmatter;
		for (const key of [
			"subtitle",
			"translator",
			"isbn",
			"pages",
			"original_title",
			"description",
			"toc",
			"category",
			"cover",
		]) {
			expect(fm).not.toHaveProperty(key);
		}
		expect(fm?.language).toBe("en");
		expect(fm?.yes24_id).toBe("120413897");
	});

	it("읽는 중으로 등록하면 입력한 시작일을 남긴다", async () => {
		await armarium.registerFromSource("23030284", { status: "reading", startDate: "2026-12-01" });

		const fm = vault.note("armarium/사피엔스.md")?.frontmatter;
		expect(fm?.status).toBe("reading");
		expect(fm?.start_date).toBe("2026-12-01");
		expect(fm).not.toHaveProperty("end_date");
	});

	it("이미 등록한 ISBN의 판본을 고르면 막힌다", async () => {
		await armarium.registerBook({
			title: "사피엔스 (직접 입력)",
			authors: [],
			publisher: "",
			publishedDate: "",
			isbn: "978-89-349-7246-4",
			status: "finished",
		});

		const result = await armarium.registerFromSource("23030284", { status: "want-to-read" });

		expect(result).toEqual({ ok: false, reason: "duplicate-isbn", existingPath: "armarium/사피엔스 (직접 입력).md" });
		expect(vault.paths()).toHaveLength(1);
	});
});
