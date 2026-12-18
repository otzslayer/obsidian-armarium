import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { HttpGet, HttpGetBytes } from "../../src/sources/http";
import { Yes24Source } from "../../src/sources/yes24";

// 스펙 #1의 테스트 경계 2: 실제로 받아 저장한 YES24 응답을 넣고 책 정보로 바뀐 결과를 확인한다.
const FIXTURES = join(__dirname, "../fixtures/yes24");

function fixture(name: string): { status: number; json: unknown } {
	const json = JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), "utf8")) as { success: boolean };
	const status = name === "search-none" ? 404 : 200;
	return { status, json };
}

/** 요청 주소에 따라 저장한 응답을 돌려주는 가짜 HTTP. 보낸 요청은 requests에 남는다. */
function fakeHttp(respond: (url: URL) => { status: number; json: unknown }) {
	const requests: { url: URL; headers: Record<string, string> }[] = [];
	const http: HttpGet = async ({ url, headers }) => {
		const parsed = new URL(url);
		requests.push({ url: parsed, headers });
		return respond(parsed);
	};
	return { http, requests };
}

/** 책등 주소에 저장한 이미지를 돌려주는 가짜 HTTP. 받은 주소는 urls에 남는다. */
function fakeImages(respond: (url: string) => Promise<{ status: number; bytes: ArrayBuffer }>) {
	const urls: string[] = [];
	const httpBytes: HttpGetBytes = async (url) => {
		urls.push(url);
		return respond(url);
	};
	return { httpBytes, urls };
}

function image(name: string): Promise<{ status: number; bytes: ArrayBuffer }> {
	const file = readFileSync(join(FIXTURES, name));
	return Promise.resolve({ status: 200, bytes: file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) });
}

/** 실제 책등 이미지가 있는 사피엔스의 책등을 돌려준다. */
const REAL_SPINE = () => image("side-sapiens.jpg");
/** 책등 이미지가 없는 책에 YES24가 돌려주는 280×400 회색 대체 이미지. */
const PLACEHOLDER_SPINE = () => image("side-placeholder.jpg");

/** 실제 상품 페이지에서 제목 영역만 남긴 조각. feature는 제목 옆 표기이고 없으면 표기가 없는 페이지다. */
function productPage(feature?: string): Promise<{ status: number; bytes: ArrayBuffer }> {
	const html = `<div class="gd_titArea">
        <strong class="iconC icon_res"><em class="txt">외서</em></strong>
        <h2 class="gd_name">Hogwarts Coat of Arms Hardcover Journal</h2>
                ${feature === undefined ? "" : `<span class="gd_feature">[ ${feature} ]</span>`}
</div>`;
	return Promise.resolve({ status: 200, bytes: new TextEncoder().encode(html).buffer as ArrayBuffer });
}

/** 저장한 상세 응답을 돌려주는 출처. 책등 이미지와 상품 페이지 요청은 imageUrls와 pageUrls에 나눠 남긴다. */
function sourceReturning(name: string, spine = REAL_SPINE, page = () => productPage()) {
	const { http, requests } = fakeHttp(() => fixture(name));
	const images = fakeImages(spine);
	const pages = fakeImages(page);
	const httpBytes: HttpGetBytes = (url) =>
		new URL(url).hostname === "www.yes24.com" ? pages.httpBytes(url) : images.httpBytes(url);
	return {
		source: new Yes24Source(http, () => "test-key", httpBytes),
		requests,
		imageUrls: images.urls,
		pageUrls: pages.urls,
	};
}

describe("YES24 검색", () => {
	it("검색 결과에서 표지, 제목, 저자, 출판사, 출간일을 꺼낸다", async () => {
		const { source } = sourceReturning("search-sapiens");

		const results = await source.search("사피엔스");

		expect(results[0]).toEqual({
			source: "yes24",
			sourceId: "23030284",
			title: "사피엔스",
			authors: ["유발 하라리"],
			publisher: "김영사",
			publishedDate: "2015-11-23",
			coverUrl: "https://image.yes24.com/goods/23030284/L",
		});
	});

	it("키를 X-Api-Key 헤더로 보내고 검색어를 query로 보낸다", async () => {
		const { source, requests } = sourceReturning("search-sapiens");

		await source.search("사피엔스");

		expect(requests[0].url.pathname).toBe("/v1/goods/itemList");
		expect(requests[0].url.searchParams.get("query")).toBe("사피엔스");
		expect(requests[0].headers["X-Api-Key"]).toBe("test-key");
	});

	it("검색에서는 책등 이미지를 요청하지 않는다", async () => {
		const { source, imageUrls } = sourceReturning("search-sapiens");

		await source.search("사피엔스");

		expect(imageUrls).toEqual([]);
	});

	it("ISBN으로 검색하면 그 판본 하나를 돌려준다", async () => {
		const { source } = sourceReturning("search-isbn");

		const results = await source.search("9788936434120");

		expect(results.map((r) => [r.sourceId, r.title])).toEqual([["13137546", "소년이 온다"]]);
	});

	it("국내도서와 외국도서만 남기고 eBook과 음반은 뺀다", async () => {
		const { source } = sourceReturning("search-clean-code");

		const titles = (await source.search("Clean Code")).map((r) => r.title);

		expect(titles).not.toContain("Clean Code(클린 코드)");
		expect(titles.some((t) => t.includes("Vinyl"))).toBe(false);
		expect(titles).toContain(
			"Get Your Hands Dirty on Clean Architecture: Build 'clean' applications with code examples in Java",
		);
		expect(titles).toHaveLength(8);
	});

	it("검색 결과가 없다는 404 응답은 빈 목록으로 돌려준다", async () => {
		const { source } = sourceReturning("search-none");

		expect(await source.search("ㅁㄴㅇㄹqwerzxcv")).toEqual([]);
	});

	it("키가 잘못됐다는 401 응답은 키를 확인하라는 오류로 알린다", async () => {
		const { http } = fakeHttp(() => ({
			status: 401,
			json: { success: false, message: "유효하지 않은 API Key입니다.", data: null, errorCode: "AUTH_002" },
		}));

		await expect(new Yes24Source(http, () => "bad", fakeImages(REAL_SPINE).httpBytes).search("x")).rejects.toThrow(
			"YES24 키",
		);
	});
});

describe("YES24 상세 조회", () => {
	it("상품 번호로 상세 정보를 요청한다", async () => {
		const { source, requests } = sourceReturning("detail-sapiens");

		await source.detail("23030284");

		const { pathname, searchParams } = requests[0].url;
		expect(pathname).toBe("/v1/goods/itemDetail");
		expect(Object.fromEntries(searchParams)).toEqual({ searchType: "ItemId", query: "23030284", detail: "Y" });
	});

	it("번역서의 책 정보를 꺼낸다", async () => {
		const { source } = sourceReturning("detail-sapiens");

		const book = await source.detail("23030284");

		expect(book).toMatchObject({
			source: "yes24",
			sourceId: "23030284",
			title: "사피엔스",
			subtitle: "유인원에서 사이보그까지, 인간 역사의 대담하고 위대한 질문",
			authors: ["유발 하라리"],
			translators: ["조현욱"],
			publisher: "김영사",
			publishedDate: "2015-11-23",
			isbn: "9788934972464",
			pages: 636,
			originalTitle: "Sapiens: A Brief History of Humankind",
			category: "인문",
			language: "ko",
			coverUrl: "https://image.yes24.com/goods/23030284/L",
			link: "https://www.yes24.com/product/goods/23030284",
		});
	});

	it("소개글과 목차에서 HTML 태그와 \\r을 지운다", async () => {
		const { source } = sourceReturning("detail-sapiens");

		const book = await source.detail("23030284");

		expect(book.description).toMatch(/^출간 10주년·200쇄·115만부 기념\n유발 하라리 특별 서문 수록\n/);
		expect(book.toc).toContain("\n\n제1부 인지혁명\n\n1. 별로 중요치 않은 동물\n");
		expect(`${book.description}${book.toc}`).not.toMatch(/[<>\r]/);
	});

	it("원제 표시가 번역서인 제목은 원제로 남기지 않는다", async () => {
		// 소년이 온다의 originalTitle은 영역판 제목 Human Acts이고 originalTranslation이 "번역서"다.
		const { source } = sourceReturning("detail-sonyeon");

		const book = await source.detail("13137546");

		expect(book.originalTitle).toBeUndefined();
		expect(book.authors).toEqual(["한강"]);
		expect(book.translators).toEqual([]);
		expect(book.category).toBe("소설/시/희곡");
	});

	it("원제가 빈 문자열이면 원제를 남기지 않는다", async () => {
		const { source } = sourceReturning("detail-world-history-set");

		expect((await source.detail("5836570")).originalTitle).toBeUndefined();
	});

	it.each([
		["detail-sociology", { authors: ["앤서니 기든스", "필립 서튼"], translators: ["김미숙", "김용학"] }],
		["detail-little-prince", { authors: ["생텍쥐페리"], translators: ["박성창"] }],
		["detail-mistakes-ok", { authors: ["마키타 신지"], translators: ["유문조"] }],
		["detail-world-history-set", { authors: ["이현세", "강주현", "전영신", "김기정"], translators: [] }],
		["detail-clean-architecture", { authors: ["Hombergs, Tom"], translators: [] }],
		["detail-norwegian-wood", { authors: ["Mytting, Lars"], translators: ["Ferguson, Robert"] }],
	])("%s의 저자와 번역자를 나눈다", async (name, expected) => {
		const { source } = sourceReturning(name);

		const { authors, translators } = await source.detail("0");

		expect({ authors, translators }).toEqual(expected);
	});

	it("외국도서는 카테고리를 비워 두고 언어를 영어로 남긴다", async () => {
		const { source } = sourceReturning("detail-clean-architecture");

		const book = await source.detail("120413897");

		expect(book.category).toBeUndefined();
		expect(book.language).toBe("en");
	});

	it.each([
		["detail-clean-code-ja", "ja"],
		["detail-three-body", "zh"],
	])("%s는 분류 문자열로 언어 %s를 고른다", async (name, language) => {
		const { source } = sourceReturning(name);

		const book = await source.detail("0");

		expect(book.language).toBe(language);
		expect(book.category).toBeUndefined();
	});

	it.each([
		"https://evil.example/x",
		"https://www.yes24.com/product/goods/1) [x](https://evil.example",
		"javascript:alert(1)",
	])("상품 링크 %j는 상품 번호로 만든 주소로 바꾼다", async (link) => {
		const sapiens = fixture("detail-sapiens") as { status: number; json: { data: { items: { link: string }[] } } };
		sapiens.json.data.items[0].link = link;
		const { http } = fakeHttp(() => sapiens);

		const book = await new Yes24Source(http, () => "test-key", fakeImages(REAL_SPINE).httpBytes).detail("23030284");

		expect(book.link).toBe("https://www.yes24.com/product/goods/23030284");
	});

	it("실제 책등 이미지가 있으면 sideCover 주소를 책등 주소로, height를 두께로 남긴다", async () => {
		const { source, imageUrls } = sourceReturning("detail-sapiens", REAL_SPINE);

		const book = await source.detail("23030284");

		expect(imageUrls).toEqual(["https://image.yes24.com/goods/23030284/SIDE/L"]);
		expect(book.spineUrl).toBe("https://image.yes24.com/goods/23030284/SIDE/L");
		expect(book.thickness).toBe(35);
	});

	it("책등을 확인하지 않게 하면 sideCover 주소를 받지 않고 책등 주소도 남기지 않는다", async () => {
		const { source, imageUrls } = sourceReturning("detail-sapiens", REAL_SPINE);

		const book = await source.detail("23030284", { spine: false });

		expect(imageUrls).toEqual([]);
		expect(book.spineUrl).toBeUndefined();
		expect(book.height).toBe(215);
	});

	it("length를 책 높이로, height를 두께로 남긴다", async () => {
		const { source } = sourceReturning("detail-sapiens");

		const book = await source.detail("23030284");

		expect(book.height).toBe(215);
		expect(book.thickness).toBe(35);
	});

	it("sideCover 주소가 회색 대체 이미지를 돌려주면 책등 주소를 남기지 않는다", async () => {
		const { source, imageUrls } = sourceReturning("detail-clean-architecture", PLACEHOLDER_SPINE);

		const book = await source.detail("120413897");

		expect(imageUrls).toEqual(["https://image.yes24.com/goods/120413897/SIDE/L"]);
		expect(book.spineUrl).toBeUndefined();
		expect(book.thickness).toBe(9);
	});

	it.each([
		["요청이 예외를 내면", () => Promise.reject(new Error("net::ERR_INTERNET_DISCONNECTED"))],
		["500 응답을 받으면", () => Promise.resolve({ status: 500, bytes: new ArrayBuffer(0) })],
	])("책등 이미지 %s 책등 주소 없이 책 정보를 돌려준다", async (_, spine) => {
		const { source } = sourceReturning("detail-sapiens", spine);

		const book = await source.detail("23030284");

		expect(book.title).toBe("사피엔스");
		expect(book.spineUrl).toBeUndefined();
		expect(book.thickness).toBe(35);
	});

	it("국내도서는 itemFormat이 양장이면 양장본으로 남기고 상품 페이지를 받지 않는다", async () => {
		const { source, pageUrls } = sourceReturning("detail-little-prince");

		expect((await source.detail("1457563")).binding).toBe("hardcover");
		expect(pageUrls).toEqual([]);
	});

	it.each([null, "", "반양장"])("국내도서의 itemFormat이 %j이면 제본을 비워 둔다", async (itemFormat) => {
		const prince = fixture("detail-little-prince") as {
			status: number;
			json: { data: { items: { itemFormat: string | null }[] } };
		};
		prince.json.data.items[0].itemFormat = itemFormat;
		const { http } = fakeHttp(() => prince);

		const book = await new Yes24Source(http, () => "test-key", fakeImages(REAL_SPINE).httpBytes).detail("1457563");

		expect(book.binding).toBeUndefined();
	});

	it.each(["Hardcover", "Hardback", "7 Hardcover, Boxed Set"])(
		"외국도서는 상품 페이지의 제목 옆 표기가 %j이면 양장본으로 남긴다",
		async (feature) => {
			const { source, pageUrls } = sourceReturning("detail-clean-architecture", REAL_SPINE, () => productPage(feature));

			expect((await source.detail("120413897")).binding).toBe("hardcover");
			expect(pageUrls).toEqual(["https://www.yes24.com/product/goods/120413897"]);
		},
	);

	it.each(["Paperback, 2nd Edition", undefined])(
		"외국도서의 제목 옆 표기가 %j이면 제목에 Hardcover가 있어도 제본을 비워 둔다",
		async (feature) => {
			const { source } = sourceReturning("detail-clean-architecture", REAL_SPINE, () => productPage(feature));

			expect((await source.detail("120413897")).binding).toBeUndefined();
		},
	);

	it.each([
		["요청이 예외를 내면", () => Promise.reject(new Error("net::ERR_INTERNET_DISCONNECTED"))],
		["500 응답을 받으면", async () => ({ ...(await productPage("Hardcover")), status: 500 })],
	])("상품 페이지 %s 제본 없이 책 정보를 돌려준다", async (_, page) => {
		const { source } = sourceReturning("detail-clean-architecture", REAL_SPINE, page);

		const book = await source.detail("120413897");

		expect(book.binding).toBeUndefined();
		expect(book.thickness).toBe(9);
	});

	it("제본을 확인하지 않게 하면 외국도서의 상품 페이지를 받지 않는다", async () => {
		const { source, pageUrls } = sourceReturning("detail-clean-architecture");

		await source.detail("120413897", { binding: false });

		expect(pageUrls).toEqual([]);
	});

	it("상세 조회 결과가 없으면 오류로 알린다", async () => {
		const { source } = sourceReturning("search-none");

		await expect(source.detail("1")).rejects.toThrow("YES24에서 상품을 찾지 못했습니다");
	});
});
