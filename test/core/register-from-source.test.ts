import { beforeEach, describe, expect, it } from "vitest";
import type { Armarium } from "../../src/core/armarium";
import type { SourceBook } from "../../src/core/metadata-source";
import { MemorySource } from "../fakes/memory-source";
import { testArmarium } from "../fakes/armarium";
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
	spineUrl: "https://image.yes24.com/goods/23030284/SIDE/L",
	thickness: 35,
	height: 215,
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
		source = new MemorySource("yes24", [SAPIENS, CLEAN_ARCHITECTURE]);
		armarium = testArmarium({ vault, sources: [source] });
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
		const result = await armarium.registerFromSource(
			{ source: "yes24", sourceId: "23030284" },
			{ status: "want-to-read" },
		);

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
			spine: "https://image.yes24.com/goods/23030284/SIDE/L",
			thickness: 35,
			height: 215,
			status: "want-to-read",
			created: "2026-12-15",
		});
	});

	it("YES24 책 노트 본문 끝에 상품 링크가 붙은 출처 표기를 넣는다", async () => {
		await armarium.registerFromSource({ source: "yes24", sourceId: "23030284" }, { status: "want-to-read" });

		expect(vault.note("armarium/사피엔스.md")?.body).toBe(
			"## 인용\n\n## 출처\n\n도서 정보 제공: [예스24](https://www.yes24.com/product/goods/23030284)\n",
		);
	});

	it("출처가 주지 않은 값은 속성을 만들지 않는다", async () => {
		await armarium.registerFromSource({ source: "yes24", sourceId: "120413897" }, { status: "want-to-read" });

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
			"spine",
			"thickness",
			"height",
		]) {
			expect(fm).not.toHaveProperty(key);
		}
		expect(fm?.language).toBe("en");
		expect(fm?.yes24_id).toBe("120413897");
	});

	it("읽는 중으로 등록하면 입력한 시작일을 남긴다", async () => {
		await armarium.registerFromSource(
			{ source: "yes24", sourceId: "23030284" },
			{ status: "reading", startDate: "2026-12-01" },
		);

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

		const result = await armarium.registerFromSource(
			{ source: "yes24", sourceId: "23030284" },
			{ status: "want-to-read" },
		);

		expect(result).toEqual({ ok: false, reason: "duplicate-isbn", existingPath: "armarium/사피엔스 (직접 입력).md" });
		expect(vault.paths()).toHaveLength(1);
	});
});

const HOMBERGS_GOOGLE: SourceBook = {
	source: "google-books",
	sourceId: "g-hombergs",
	title: "Get Your Hands Dirty on Clean Architecture",
	authors: ["Tom Hombergs"],
	translators: [],
	publisher: "Packt",
	publishedDate: "2023-07-14",
	isbn: "9781805128373",
	pages: 168,
	language: "en",
	coverUrl: "https://books.google.com/books/content?id=g-hombergs",
	link: "https://books.google.com/books?id=g-hombergs",
};

const HOMBERGS_OPEN_LIBRARY: SourceBook = {
	...HOMBERGS_GOOGLE,
	source: "open-library",
	sourceId: "OL51809608M",
	link: "https://openlibrary.org/books/OL51809608M",
};

describe("출처 순서", () => {
	function armariumWith(yes24Books: SourceBook[], googleBooks: SourceBook[], openLibraryBooks: SourceBook[]) {
		const yes24 = new MemorySource("yes24", yes24Books);
		const google = new MemorySource("google-books", googleBooks);
		const openLibrary = new MemorySource("open-library", openLibraryBooks);
		const vault = new MemoryVault();
		const armarium = testArmarium({ vault, sources: [yes24, google, openLibrary] });
		return { armarium, vault, yes24, google, openLibrary };
	}

	it("YES24에 결과가 있으면 Google Books와 Open Library를 검색하지 않는다", async () => {
		const { armarium, google, openLibrary } = armariumWith([CLEAN_ARCHITECTURE], [HOMBERGS_GOOGLE], []);

		const results = await armarium.searchBooks("Clean Architecture");

		expect(results.map((r) => [r.source, r.sourceId])).toEqual([["yes24", "120413897"]]);
		expect(google.queries).toEqual([]);
		expect(openLibrary.queries).toEqual([]);
	});

	it("YES24 결과가 없으면 Google Books를 검색하고 Open Library는 검색하지 않는다", async () => {
		const { armarium, openLibrary } = armariumWith([], [HOMBERGS_GOOGLE], [HOMBERGS_OPEN_LIBRARY]);

		const results = await armarium.searchBooks("Clean Architecture");

		expect(results.map((r) => [r.source, r.sourceId])).toEqual([["google-books", "g-hombergs"]]);
		expect(openLibrary.queries).toEqual([]);
	});

	it("Google Books 결과도 없으면 Open Library를 검색한다", async () => {
		const { armarium, yes24, google } = armariumWith([], [], [HOMBERGS_OPEN_LIBRARY]);

		const results = await armarium.searchBooks("Clean Architecture");

		expect(results.map((r) => [r.source, r.sourceId])).toEqual([["open-library", "OL51809608M"]]);
		expect(yes24.queries).toEqual(["Clean Architecture"]);
		expect(google.queries).toEqual(["Clean Architecture"]);
	});

	it("쓸 수 없는 출처는 건너뛰고 다음 출처를 검색한다", async () => {
		const { armarium, google, openLibrary } = armariumWith([], [HOMBERGS_GOOGLE], [HOMBERGS_OPEN_LIBRARY]);
		google.disable();

		const results = await armarium.searchBooks("Clean Architecture");

		expect(results.map((r) => [r.source, r.sourceId])).toEqual([["open-library", "OL51809608M"]]);
		expect(google.queries).toEqual([]);
		expect(openLibrary.queries).toEqual(["Clean Architecture"]);
	});

	it("앞 출처가 오류를 내면 다음 출처로 넘어가지 않고 오류를 알린다", async () => {
		const { armarium, yes24, google } = armariumWith([], [HOMBERGS_GOOGLE], []);
		yes24.failWith(new Error("YES24 호출 한도를 넘었습니다."));

		await expect(armarium.searchBooks("Clean Architecture")).rejects.toThrow("YES24 호출 한도");
		expect(google.queries).toEqual([]);
	});

	it("고른 후보는 그 후보를 찾은 출처에서 상세 조회한다", async () => {
		const { armarium, vault } = armariumWith([], [HOMBERGS_GOOGLE], [HOMBERGS_OPEN_LIBRARY]);

		await armarium.registerFromSource({ source: "open-library", sourceId: "OL51809608M" }, { status: "want-to-read" });

		expect(vault.paths()).toEqual(["armarium/Get Your Hands Dirty on Clean Architecture.md"]);
	});

	it.each([HOMBERGS_GOOGLE, HOMBERGS_OPEN_LIBRARY])(
		"$source에서 등록한 책은 쪽수, 표지 주소, 언어를 남기고 YES24 출처 표기는 넣지 않는다",
		async (book) => {
			const { armarium, vault } = armariumWith([], [HOMBERGS_GOOGLE], [HOMBERGS_OPEN_LIBRARY]);

			await armarium.registerFromSource(book, { status: "want-to-read" });

			const note = vault.note("armarium/Get Your Hands Dirty on Clean Architecture.md");
			expect(note?.frontmatter).toMatchObject({ pages: 168, cover: book.coverUrl, language: "en" });
			expect(note?.frontmatter).not.toHaveProperty("yes24_id");
			expect(note?.body).toBe("## 인용\n");
		},
	);
});

describe("출처 책 정보의 공통 규칙", () => {
	async function registerGoogle(overrides: Partial<SourceBook>) {
		const vault = new MemoryVault();
		const google = new MemorySource("google-books", [{ ...HOMBERGS_GOOGLE, ...overrides }]);
		const armarium = testArmarium({ vault, sources: [google] });
		await armarium.registerFromSource(HOMBERGS_GOOGLE, { status: "want-to-read" });
		return vault.note("armarium/Get Your Hands Dirty on Clean Architecture.md")?.frontmatter;
	}

	it("출처가 준 제목, 저자, 출판사의 앞뒤 공백과 빈 값은 남기지 않는다", async () => {
		const fm = await registerGoogle({
			title: "  Get Your Hands Dirty on Clean Architecture ",
			authors: [" Tom Hombergs ", ""],
			publisher: "  ",
			subtitle: "",
			coverUrl: " ",
		});

		expect(fm).toMatchObject({ title: "Get Your Hands Dirty on Clean Architecture", author: ["Tom Hombergs"] });
		for (const key of ["publisher", "subtitle", "cover"]) expect(fm).not.toHaveProperty(key);
	});

	it.each([0, -3, 12.5, Number.NaN])("양수 정수가 아닌 쪽수는 남기지 않는다: %s", async (pages) => {
		expect(await registerGoogle({ pages })).not.toHaveProperty("pages");
	});

	it.each([0, -3, Number.NaN, Number.POSITIVE_INFINITY])(
		"0보다 큰 수가 아닌 두께는 남기지 않는다: %s",
		async (thickness) => {
			expect(await registerGoogle({ thickness })).not.toHaveProperty("thickness");
		},
	);

	it.each([0, -3, Number.NaN, Number.POSITIVE_INFINITY])(
		"0보다 큰 수가 아닌 책 높이는 남기지 않는다: %s",
		async (height) => {
			expect(await registerGoogle({ height })).not.toHaveProperty("height");
		},
	);

	it("출처가 양장본이라고 알려 준 책은 제본을 hardcover로 남긴다", async () => {
		expect((await registerGoogle({ binding: "hardcover" }))?.binding).toBe("hardcover");
	});

	it.each([undefined, "Paperback" as "hardcover"])("양장본이 아닌 제본은 남기지 않는다: %s", async (binding) => {
		expect(await registerGoogle({ binding })).not.toHaveProperty("binding");
	});

	it.each(["2023", "2023-07", "2023-07-14"])("출간일은 알려진 만큼 그대로 남긴다: %s", async (publishedDate) => {
		expect((await registerGoogle({ publishedDate }))?.published_date).toBe(publishedDate);
	});

	it.each(["July 2023", "2023-7-14", "2023-07-14T00:00:00Z"])(
		"YYYY, YYYY-MM, YYYY-MM-DD가 아닌 출간일은 남기지 않는다: %s",
		async (publishedDate) => {
			expect(await registerGoogle({ publishedDate })).not.toHaveProperty("published_date");
		},
	);

	it.each([
		["zh-CN", "zh"],
		["EN", "en"],
		["pt-BR", "pt"],
	])("언어 코드를 두 글자로 줄인다: %s → %s", async (language, expected) => {
		expect((await registerGoogle({ language }))?.language).toBe(expected);
	});

	it.each(["und", "eng", "x"])("두 글자로 줄일 수 없는 언어 코드는 남기지 않는다: %s", async (language) => {
		expect(await registerGoogle({ language })).not.toHaveProperty("language");
	});
});
