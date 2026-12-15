import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GoogleBooksSource } from "../../src/sources/google-books";
import type { HttpGet } from "../../src/sources/http";

// 스펙 #1의 테스트 경계 2: 실제로 받아 저장한 Google Books 응답을 넣고 책 정보로 바뀐 결과를 확인한다.
const FIXTURES = join(__dirname, "../fixtures/google-books");

function fixture(name: string): { status: number; json: unknown } {
	return { status: 200, json: JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), "utf8")) };
}

function sourceReturning(name: string, apiKey = "test-key") {
	const requests: URL[] = [];
	const http: HttpGet = async ({ url }) => {
		requests.push(new URL(url));
		return fixture(name);
	};
	return { source: new GoogleBooksSource(http, () => apiKey), requests };
}

describe("Google Books 검색", () => {
	it("검색 결과에서 표지, 제목, 저자, 출판사, 출간일을 꺼낸다", async () => {
		const { source } = sourceReturning("search-pragmatic");

		const results = await source.search("the pragmatic programmer");

		expect(results[0]).toEqual({
			source: "google-books",
			sourceId: "5wBQEp6ruIAC",
			title: "The Pragmatic Programmer",
			authors: ["Andrew Hunt", "David Thomas"],
			publisher: "Addison-Wesley Professional",
			publishedDate: "1999-10-20",
			coverUrl:
				"https://books.google.com/books/content?id=5wBQEp6ruIAC&printsec=frontcover&img=1&zoom=1&source=gbs_api",
		});
	});

	it("키와 검색어를 보내고 책만 요청한다", async () => {
		const { source, requests } = sourceReturning("search-pragmatic");

		await source.search("the pragmatic programmer");

		expect(requests[0].origin + requests[0].pathname).toBe("https://www.googleapis.com/books/v1/volumes");
		expect(requests[0].searchParams.get("q")).toBe("the pragmatic programmer");
		expect(requests[0].searchParams.get("printType")).toBe("books");
		expect(requests[0].searchParams.get("key")).toBe("test-key");
	});

	it("ISBN은 isbn: 검색으로 바꿔 그 판본을 돌려준다", async () => {
		const { source, requests } = sourceReturning("search-isbn");

		const results = await source.search("978-0-14-143951-8");

		expect(requests[0].searchParams.get("q")).toBe("isbn:9780141439518");
		expect(results.map((r) => [r.sourceId, r.title])).toEqual([
			["BC1TzgEACAAJ", "Pride and Prejudice (Penguin Classics)"],
		]);
	});

	it("결과가 없으면 빈 목록을 돌려준다", async () => {
		const { source } = sourceReturning("search-none");

		expect(await source.search("zxqvwkjh qqqq wxyz")).toEqual([]);
	});

	it("키가 있을 때만 쓸 수 있는 출처로 알린다", () => {
		expect(sourceReturning("search-pragmatic", "test-key").source.enabled()).toBe(true);
		expect(sourceReturning("search-pragmatic", "").source.enabled()).toBe(false);
	});

	it("요청이 실패하면 상태 코드와 함께 오류를 알린다", async () => {
		const source = new GoogleBooksSource(
			async () => ({ status: 429, json: null }),
			() => "test-key",
		);

		await expect(source.search("x")).rejects.toThrow("Google Books 요청 실패 (429)");
	});
});

describe("Google Books 상세 조회", () => {
	it("책 번호와 키로 상세 정보를 요청한다", async () => {
		const { source, requests } = sourceReturning("detail-pragmatic");

		await source.detail("5wBQEp6ruIAC");

		expect(requests[0].origin + requests[0].pathname).toBe("https://www.googleapis.com/books/v1/volumes/5wBQEp6ruIAC");
		expect(requests[0].searchParams.get("key")).toBe("test-key");
	});

	it("책 정보와 인쇄본 쪽수, 표지 주소, 언어를 꺼낸다", async () => {
		const { source } = sourceReturning("detail-pragmatic");

		const book = await source.detail("5wBQEp6ruIAC");

		expect(book).toMatchObject({
			source: "google-books",
			sourceId: "5wBQEp6ruIAC",
			title: "The Pragmatic Programmer",
			subtitle: "From Journeyman to Master",
			authors: ["Andrew Hunt", "David Thomas"],
			translators: [],
			publisher: "Addison-Wesley Professional",
			publishedDate: "1999-10-20",
			isbn: "9780132119177",
			pages: 346,
			language: "en",
			coverUrl:
				"https://books.google.com/books/content?id=5wBQEp6ruIAC&printsec=frontcover&img=1&zoom=3&source=gbs_api",
			link: "https://books.google.com/books?id=5wBQEp6ruIAC",
		});
		expect(book.category).toBeUndefined();
	});

	it("소개글의 HTML 태그를 지운다", async () => {
		const { source } = sourceReturning("detail-pragmatic");

		const book = await source.detail("5wBQEp6ruIAC");

		expect(book.description).toMatch(/^What others in the trenches say about The Pragmatic Programmer\.\.\./);
		expect(book.description).not.toMatch(/<[a-z]/i);
	});

	it("표지가 없는 책은 표지 주소를 비워 두고 언어는 그대로 남긴다", async () => {
		const { source } = sourceReturning("detail-hobbit-de");

		const book = await source.detail("liRYAwAACAAJ");

		expect(book.coverUrl).toBeUndefined();
		expect(book).toMatchObject({ language: "de", pages: 397, isbn: "9783791535548", publishedDate: "1995" });
	});

	it.each([
		["detail-pragmatic", "5wBQEp6ruIAC", 240],
		["detail-hobbit-de", "liRYAwAACAAJ", 200],
	])("%s의 판형 높이(cm)를 책 높이(mm)로 바꾼다", async (name, id, height) => {
		const { source } = sourceReturning(name);

		expect((await source.detail(id)).height).toBe(height);
	});

	it.each([["9.45 in"], ["24 cm wide"], [""]])("판형 높이가 %j이면 책 높이를 비워 둔다", async (text) => {
		const json = fixture("detail-pragmatic").json as { volumeInfo: { dimensions?: { height?: string } } };
		json.volumeInfo.dimensions = { height: text };
		const source = new GoogleBooksSource(
			async () => ({ status: 200, json }),
			() => "test-key",
		);

		expect((await source.detail("5wBQEp6ruIAC")).height).toBeUndefined();
	});
});
