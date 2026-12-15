import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { OpenLibrarySource } from "../../src/sources/open-library";
import type { HttpGet } from "../../src/sources/yes24";

// 스펙 #1의 시험 경계 2: 실제로 받아 저장한 Open Library 응답을 넣고 책 정보로 바뀐 결과를 확인한다.
const FIXTURES = join(__dirname, "../fixtures/open-library");

function fixture(name: string): { status: number; json: unknown } {
	return { status: 200, json: JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), "utf8")) };
}

function sourceReturning(name: string) {
	const requests: { url: URL; headers: Record<string, string> }[] = [];
	const http: HttpGet = async ({ url, headers }) => {
		requests.push({ url: new URL(url), headers });
		return fixture(name);
	};
	return { source: new OpenLibrarySource(http), requests };
}

describe("Open Library 검색", () => {
	it("작품마다 가장 잘 맞는 판본 하나를 후보로 꺼낸다", async () => {
		const { source } = sourceReturning("search-pragmatic");

		const results = await source.search("the pragmatic programmer");

		expect(results[0]).toEqual({
			source: "open-library",
			sourceId: "OL7408140M",
			title: "The Pragmatic Programmer",
			authors: ["Andrew Hunt", "Dave Thomas"],
			publisher: "Addison-Wesley",
			publishedDate: "1999",
			coverUrl: "https://covers.openlibrary.org/b/id/15136784-M.jpg",
		});
	});

	it("영어로 적힌 출간일을 YYYY-MM-DD로 바꾼다", async () => {
		const { source } = sourceReturning("search-pragmatic");

		const results = await source.search("the pragmatic programmer");

		expect(results.find((r) => r.sourceId === "OL7408609M")?.publishedDate).toBe("2000-12-15");
		expect(results.find((r) => r.sourceId === "OL26833523M")?.publishedDate).toBe("2018-03-05");
	});

	it("검색어를 q로 보내고 판본 필드를 함께 요청한다", async () => {
		const { source, requests } = sourceReturning("search-pragmatic");

		await source.search("the pragmatic programmer");

		expect(requests[0].url.origin + requests[0].url.pathname).toBe("https://openlibrary.org/search.json");
		expect(requests[0].url.searchParams.get("q")).toBe("the pragmatic programmer");
		expect(requests[0].url.searchParams.get("fields")).toContain("editions.key");
	});

	it("ISBN으로 검색하면 그 판본을 돌려준다", async () => {
		const { source } = sourceReturning("search-isbn");

		const results = await source.search("9780141439518");

		expect(results.map((r) => [r.sourceId, r.title])).toEqual([["OL3700132M", "Pride and Prejudice"]]);
	});

	it("결과가 없으면 빈 목록을 돌려준다", async () => {
		const { source } = sourceReturning("search-none");

		expect(await source.search("zxqvwkjh qqqq")).toEqual([]);
	});

	it("요청이 실패하면 상태 코드와 함께 오류를 알린다", async () => {
		const source = new OpenLibrarySource(async () => ({ status: 503, json: null }));

		await expect(source.search("x")).rejects.toThrow("Open Library 요청 실패 (503)");
	});
});

describe("Open Library 상세 조회", () => {
	it("판본 번호로 상세 정보를 요청한다", async () => {
		const { source, requests } = sourceReturning("detail-pragmatic");

		await source.detail("OL7408140M");

		expect(requests[0].url.origin + requests[0].url.pathname).toBe("https://openlibrary.org/api/books");
		expect(requests[0].url.searchParams.get("bibkeys")).toBe("OLID:OL7408140M");
		expect(requests[0].url.searchParams.get("jscmd")).toBe("details");
	});

	it("판본의 책 정보와 쪽수, 표지 주소, 언어를 꺼낸다", async () => {
		const { source } = sourceReturning("detail-pragmatic");

		const book = await source.detail("OL7408140M");

		expect(book).toMatchObject({
			source: "open-library",
			sourceId: "OL7408140M",
			title: "The Pragmatic Programmer",
			subtitle: "From Journeyman to Master",
			authors: ["Andrew Hunt", "David Thomas"],
			translators: [],
			publisher: "Addison-Wesley",
			publishedDate: "1999",
			isbn: "9780201616224",
			pages: 352,
			language: "en",
			coverUrl: "https://covers.openlibrary.org/b/id/15277449-L.jpg",
			link: "https://openlibrary.org/books/OL7408140M",
		});
		expect(book.description).toMatch(/^Ward Cunningham Straight from the programming trenches/);
		expect(book).not.toHaveProperty("category");
	});

	it("글 객체로 온 소개글도 문자열로 꺼낸다", async () => {
		const { source } = sourceReturning("detail-pride");

		const book = await source.detail("OL3700132M");

		expect(book.description).toMatch(/^When Elizabeth Bennet first meets/);
		expect(book.pages).toBe(435);
	});

	it("번역서는 세 글자 언어 코드를 두 글자로 바꾸고 원제를 남긴다", async () => {
		const { source } = sourceReturning("detail-hobbit-de");

		const book = await source.detail("OL9032793M");

		expect(book).toMatchObject({ language: "de", originalTitle: "Hobbit", publishedDate: "2004-11", pages: 331 });
	});

	it("표지와 쪽수가 없는 판본은 그 값을 비워 둔다", async () => {
		const { source } = sourceReturning("detail-clean-architecture");

		const book = await source.detail("OL51809608M");

		expect(book).not.toHaveProperty("coverUrl");
		expect(book).not.toHaveProperty("pages");
		expect(book.authors).toEqual(["Tom Hombergs", "Gernot Starke"]);
	});

	it("없는 판본이면 오류를 알린다", async () => {
		const source = new OpenLibrarySource(async () => ({ status: 200, json: {} }));

		await expect(source.detail("OL0000000M")).rejects.toThrow("Open Library에서 판본을 찾지 못했습니다");
	});
});
