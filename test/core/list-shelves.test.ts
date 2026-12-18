import { beforeEach, describe, expect, it } from "vitest";
import { type Armarium, isBookNotePath } from "../../src/core/armarium";
import type { Frontmatter } from "../../src/core/vault-port";
import { testArmarium } from "../fakes/armarium";
import { MemoryVault } from "../fakes/memory-vault";

describe("선반 목록 계산", () => {
	let vault: MemoryVault;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		armarium = testArmarium({ vault });
	});

	async function addNote(name: string, frontmatter: Frontmatter): Promise<void> {
		await vault.createNote(`armarium/${name}.md`, frontmatter, "## 인용\n");
	}

	async function titlesByShelf(): Promise<Record<string, string[]>> {
		const shelves = await armarium.listShelves();
		return Object.fromEntries(shelves.map((shelf) => [shelf.status, shelf.books.map((book) => book.title)]));
	}

	async function thicknessByTitle(): Promise<Record<string, number>> {
		const [reading] = await armarium.listShelves();
		return Object.fromEntries(reading.books.map((book) => [book.title, book.thickness]));
	}

	it("책이 없어도 읽는 중, 구매함, 읽고 싶음, 다 읽음, 중단 순서로 선반 다섯 개를 돌려준다", async () => {
		const shelves = await armarium.listShelves();

		expect(shelves).toEqual([
			{ basis: "status", status: "reading", books: [] },
			{ basis: "status", status: "purchased", books: [] },
			{ basis: "status", status: "want-to-read", books: [] },
			{ basis: "status", status: "finished", books: [] },
			{ basis: "status", status: "abandoned", books: [] },
		]);
	});

	it("책은 독서 상태와 같은 선반에 책 노트 경로와 함께 놓인다", async () => {
		await addNote("소년이 온다", { title: "소년이 온다", status: "reading" });
		await addNote("채식주의자", { title: "채식주의자", status: "abandoned" });

		const shelves = await armarium.listShelves();

		expect(shelves[0].books).toMatchObject([{ path: "armarium/소년이 온다.md", title: "소년이 온다" }]);
		expect(shelves[4].books).toMatchObject([{ path: "armarium/채식주의자.md", title: "채식주의자" }]);
		expect(shelves[1].books).toEqual([]);
		expect(shelves[2].books).toEqual([]);
		expect(shelves[3].books).toEqual([]);
	});

	it("책등 주소와 두께(mm)가 있는 책은 그 값을 함께 돌려준다", async () => {
		await addNote("사피엔스", {
			title: "사피엔스",
			status: "reading",
			spine: "https://image.yes24.com/goods/23030284/SIDE/L",
			thickness: 35,
		});

		const [reading] = await armarium.listShelves();

		expect(reading.books).toEqual([
			{
				path: "armarium/사피엔스.md",
				title: "사피엔스",
				status: "reading",
				spine: { kind: "image", url: "https://image.yes24.com/goods/23030284/SIDE/L" },
				thickness: 35,
				readings: [{}],
			},
		]);
	});

	it("책등 이미지 주소가 있으면 책등 이미지를, 없으면 합성 책등을 고른다", async () => {
		await addNote("사피엔스", {
			title: "사피엔스",
			status: "reading",
			spine: "https://image.yes24.com/goods/23030284/SIDE/L",
		});
		await addNote("Clean Architecture", { title: "Clean Architecture", status: "reading", spine: " " });

		const spines = Object.fromEntries((await armarium.listShelves())[0].books.map((b) => [b.title, b.spine]));

		expect(spines).toEqual({
			사피엔스: { kind: "image", url: "https://image.yes24.com/goods/23030284/SIDE/L" },
			"Clean Architecture": { kind: "synthetic" },
		});
	});

	it("합성 책등에 쓸 저자와 표지 주소를 함께 돌려주고 비어 있는 값은 돌려주지 않는다", async () => {
		await addNote("소년이 온다", {
			title: "소년이 온다",
			status: "reading",
			author: ["한강"],
			publisher: "창비",
			cover: "https://image.yes24.com/goods/13137546/L",
		});
		// 속성 패널에서 저자를 목록이 아닌 글자로 고쳐 적었거나 값을 지운 노트.
		await addNote("가", { title: "가", status: "reading", author: "김영하", cover: null });
		await addNote("나", { title: "나", status: "reading", author: [" ", null] });

		const [reading] = await armarium.listShelves();

		expect(reading.books).toEqual([
			expect.objectContaining({ title: "가", authors: ["김영하"] }),
			expect.objectContaining({ title: "나" }),
			expect.objectContaining({
				title: "소년이 온다",
				authors: ["한강"],
				coverUrl: "https://image.yes24.com/goods/13137546/L",
			}),
		]);
		expect(reading.books[0]).not.toHaveProperty("coverUrl");
		expect(reading.books[1]).not.toHaveProperty("authors");
	});

	it("두께(mm)가 없는 책은 쪽수에 0.06mm를 곱해 두께를 추정하고 쪽수도 없으면 20mm로 놓는다", async () => {
		await addNote("가", { title: "가", status: "reading", pages: 300 });
		await addNote("나", { title: "나", status: "reading" });

		expect(await thicknessByTitle()).toEqual({ 가: 18, 나: 20 });
	});

	it("0보다 큰 수가 아닌 두께와 양의 정수가 아닌 쪽수는 없는 값으로 본다", async () => {
		await addNote("가", { title: "가", status: "reading", thickness: 0, pages: 500 });
		await addNote("나", { title: "나", status: "reading", thickness: "35", pages: "500" });
		await addNote("다", { title: "다", status: "reading", pages: 0 });

		expect(await thicknessByTitle()).toEqual({ 가: 30, 나: 20, 다: 20 });
	});

	it("책 노트의 책 높이(mm)를 책장에 넘기고, 0보다 큰 수가 아니면 비워 둔다", async () => {
		await addNote("가", { title: "가", status: "reading", height: 215 });
		await addNote("나", { title: "나", status: "reading", height: 0 });
		await addNote("다", { title: "다", status: "reading", height: "244" });
		await addNote("라", { title: "라", status: "reading" });

		const [reading] = await armarium.listShelves();
		const height = Object.fromEntries(reading.books.map((book) => [book.title, book.height]));
		expect(height).toEqual({ 가: 215, 나: undefined, 다: undefined, 라: undefined });
		expect(reading.books.filter((book) => "height" in book)).toHaveLength(1);
	});

	it("제본이 hardcover인 책만 양장본으로 책장에 넘긴다", async () => {
		await addNote("가", { title: "가", status: "reading", binding: " hardcover " });
		await addNote("나", { title: "나", status: "reading", binding: "paperback" });
		await addNote("다", { title: "다", status: "reading" });

		const [reading] = await armarium.listShelves();
		const binding = Object.fromEntries(reading.books.map((book) => [book.title, book.binding]));
		expect(binding).toEqual({ 가: "hardcover", 나: undefined, 다: undefined });
	});

	it("읽는 중 선반은 시작일이 최근인 책부터 놓는다", async () => {
		await addNote("가", { title: "가", status: "reading", start_date: "2026-03-01" });
		await addNote("나", { title: "나", status: "reading", start_date: "2026-11-20" });
		await addNote("다", { title: "다", status: "reading", start_date: "2025-12-31" });

		expect((await titlesByShelf()).reading).toEqual(["나", "가", "다"]);
	});

	it("다 읽음과 중단 선반은 시작일이 아니라 종료일이 최근인 책부터 놓는다", async () => {
		await addNote("가", { title: "가", status: "finished", start_date: "2026-01-01", end_date: "2026-02-01" });
		await addNote("나", { title: "나", status: "finished", start_date: "2025-06-01", end_date: "2026-05-01" });
		await addNote("다", { title: "다", status: "abandoned", start_date: "2026-01-01", end_date: "2026-01-10" });
		await addNote("라", { title: "라", status: "abandoned", start_date: "2025-01-01", end_date: "2026-08-10" });

		const titles = await titlesByShelf();
		expect(titles.finished).toEqual(["나", "가"]);
		expect(titles.abandoned).toEqual(["라", "다"]);
	});

	it("구매함 선반은 등록일이 최근인 책부터 놓는다", async () => {
		await addNote("가", { title: "가", status: "purchased", created: "2026-10-01" });
		await addNote("나", { title: "나", status: "purchased", created: "2026-12-01" });

		expect((await titlesByShelf()).purchased).toEqual(["나", "가"]);
	});

	it("읽고 싶음 선반은 등록일이 최근인 책부터 놓는다", async () => {
		await addNote("가", { title: "가", status: "want-to-read", created: "2026-10-01" });
		await addNote("나", { title: "나", status: "want-to-read", created: "2026-12-01" });

		expect((await titlesByShelf())["want-to-read"]).toEqual(["나", "가"]);
	});

	it("날짜 속성이 없거나 비어 있는 책은 날짜가 있는 책 뒤에 놓는다", async () => {
		await addNote("속성 없음", { title: "속성 없음", status: "finished" });
		await addNote("가", { title: "가", status: "finished", end_date: "2024-01-01" });
		// 속성 패널에서 값을 지우면 null로, 따옴표만 남기면 빈 문자열로 읽힌다.
		await addNote("null", { title: "null", status: "finished", end_date: null });
		await addNote("빈 값", { title: "빈 값", status: "finished", end_date: "" });
		await addNote("나", { title: "나", status: "finished", end_date: "2025-01-01" });

		const finished = (await titlesByShelf()).finished;
		expect(finished.slice(0, 2)).toEqual(["나", "가"]);
		expect(finished.slice(2).sort()).toEqual(["null", "빈 값", "속성 없음"].sort());
	});

	it("날짜가 같은 책끼리와 날짜가 없는 책끼리는 제목 가나다순으로 놓는다", async () => {
		await addNote("하", { title: "하루", status: "want-to-read" });
		await addNote("다", { title: "다정한 것", status: "want-to-read", created: "2026-12-15" });
		await addNote("마", { title: "마흔", status: "want-to-read" });
		await addNote("가", { title: "가면", status: "want-to-read", created: "2026-12-15" });
		await addNote("나", { title: "나무", status: "want-to-read", created: "2026-12-15" });

		expect((await titlesByShelf())["want-to-read"]).toEqual(["가면", "나무", "다정한 것", "마흔", "하루"]);
	});

	it("독서 상태가 없거나 정해진 값이 아닌 노트는 어느 선반에도 놓지 않는다", async () => {
		await addNote("상태 없음", { title: "상태 없음" });
		await addNote("옛 형식", { title: "옛 형식", status: "📖 읽는 중" });

		const shelves = await armarium.listShelves();

		expect(shelves.flatMap((shelf) => shelf.books)).toEqual([]);
	});

	it("하위 폴더의 노트는 책장에 놓지 않는다", async () => {
		await vault.createNote("armarium/보관/소년이 온다.md", { title: "소년이 온다", status: "reading" }, "");

		const shelves = await armarium.listShelves();

		expect(shelves.flatMap((shelf) => shelf.books)).toEqual([]);
	});

	it("title 속성이 없으면 파일 이름을, 숫자로 읽혔으면 문자열로 바꾼 값을 제목으로 쓴다", async () => {
		await addNote("소년이 온다", { status: "reading" });
		await addNote("1984", { title: 1984, status: "finished" });

		const titles = await titlesByShelf();
		expect(titles.reading).toEqual(["소년이 온다"]);
		expect(titles.finished).toEqual(["1984"]);
	});

	it("YAML이 Date로 읽은 날짜도 문자열 날짜와 함께 정렬한다", async () => {
		await addNote("가", { title: "가", status: "reading", start_date: new Date("2026-03-01") });
		await addNote("나", { title: "나", status: "reading", start_date: "2026-06-01" });
		await addNote("다", { title: "다", status: "reading", start_date: new Date("2026-09-01") });

		expect((await titlesByShelf()).reading).toEqual(["다", "나", "가"]);
	});
});

describe("책 노트 경로 판별", () => {
	it.each([
		["armarium/소년이 온다.md", true],
		["armarium/보관/소년이 온다.md", false],
		["armarium/표지.png", false],
		["Books/소년이 온다.md", false],
		["armarium", false],
	])("%s → %s", (path, expected) => {
		expect(isBookNotePath(path)).toBe(expected);
	});
});

describe("읽는 중인 책의 진행률", () => {
	async function progressOf(frontmatter: Frontmatter): Promise<number | undefined> {
		const vault = new MemoryVault();
		await vault.createNote("armarium/책.md", { title: "책", ...frontmatter }, "");
		const shelves = await testArmarium({ vault }).listShelves();
		return shelves.flatMap((shelf) => shelf.books)[0].progress;
	}

	it("현재 쪽수를 쪽수로 나눈 값을 돌려준다", async () => {
		expect(await progressOf({ status: "reading", pages: 200, current_page: 50 })).toBe(0.25);
	});

	it("손으로 고친 현재 쪽수가 쪽수보다 크면 1로 줄인다", async () => {
		expect(await progressOf({ status: "reading", pages: 200, current_page: 250 })).toBe(1);
	});

	it.each([
		{ status: "reading", pages: 200 },
		{ status: "reading", current_page: 50 },
		{ status: "reading", pages: 200, current_page: "50쪽" },
		{ status: "finished", pages: 200, current_page: 50 },
	])("쪽수나 현재 쪽수가 없거나 읽는 중이 아니면 진행률이 없다 (%o)", async (frontmatter) => {
		expect(await progressOf(frontmatter)).toBeUndefined();
	});
});
