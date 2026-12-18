import { beforeEach, describe, expect, it } from "vitest";
import type { Armarium } from "../../src/core/armarium";
import type { SourceBook } from "../../src/core/metadata-source";
import type { Frontmatter } from "../../src/core/vault-port";
import { testArmarium } from "../fakes/armarium";
import { MemorySource } from "../fakes/memory-source";
import { MemoryVault } from "../fakes/memory-vault";

const PATH = "armarium/책.md";

let vault: MemoryVault;
let armarium: Armarium;

beforeEach(() => {
	vault = new MemoryVault();
	armarium = testArmarium({ vault });
});

async function bookNote(frontmatter: Frontmatter, body = "## 인용\n"): Promise<void> {
	await vault.createNote(PATH, { title: "책", ...frontmatter }, body);
}

describe("평점 저장", () => {
	it("다 읽음과 중단인 책에 평점을 저장한다", async () => {
		await bookNote({ status: "finished" });
		expect(await armarium.saveRating(PATH, 4.5)).toEqual({ ok: true });
		expect(vault.note(PATH)?.frontmatter.rating).toBe(4.5);

		vault = new MemoryVault();
		armarium = testArmarium({ vault });
		await bookNote({ status: "abandoned" });
		expect(await armarium.saveRating(PATH, 0.5)).toEqual({ ok: true });
		expect(vault.note(PATH)?.frontmatter.rating).toBe(0.5);
	});

	it.each(["want-to-read", "purchased", "reading", "unknown"])("%s인 책에는 평점을 저장하지 않는다", async (status) => {
		await bookNote({ status });

		expect(await armarium.saveRating(PATH, 3)).toEqual({ ok: false, reason: "not-rateable" });
		expect(vault.note(PATH)?.frontmatter).not.toHaveProperty("rating");
	});

	it.each([0, 5.5, 3.3, -1, Number.NaN])("0.5부터 5.0까지 0.5 단위가 아닌 %s는 저장하지 않는다", async (rating) => {
		await bookNote({ status: "finished", rating: 2 });

		expect(await armarium.saveRating(PATH, rating)).toEqual({ ok: false, reason: "invalid-rating" });
		expect(vault.note(PATH)?.frontmatter.rating).toBe(2);
	});

	it("다시 매긴 평점은 이전 값을 덮어쓴다", async () => {
		await bookNote({ status: "finished", rating: 2 });

		await armarium.saveRating(PATH, 5);

		expect(vault.note(PATH)?.frontmatter.rating).toBe(5);
	});

	it("평점을 지우면 rating 속성이 사라져 아직 평가하지 않은 책이 된다", async () => {
		await bookNote({ status: "abandoned", rating: 3.5 });

		expect(await armarium.saveRating(PATH, undefined)).toEqual({ ok: true });

		expect(vault.note(PATH)?.frontmatter).not.toHaveProperty("rating");
		const book = (await armarium.listShelves()).flatMap((shelf) => shelf.books)[0];
		expect(book).not.toHaveProperty("rating");
	});

	it("책 노트가 아니면 저장하지 않는다", async () => {
		await vault.createNote("다른 폴더/책.md", { status: "finished" }, "");

		expect(await armarium.saveRating("다른 폴더/책.md", 3)).toEqual({ ok: false, reason: "not-book-note" });
		expect(await armarium.saveRating("armarium/없는 책.md", 3)).toEqual({ ok: false, reason: "not-book-note" });
	});

	it("상세 패널은 책 노트의 평점을 받고, 규칙에 맞지 않게 손으로 고친 값은 받지 않는다", async () => {
		await bookNote({ status: "finished", rating: 4.5 });
		await vault.createNote("armarium/둘.md", { title: "둘", status: "finished", rating: 4.2 }, "## 인용\n");
		await vault.createNote("armarium/셋.md", { title: "셋", status: "finished", rating: "4" }, "## 인용\n");

		const books = (await armarium.listShelves()).flatMap((shelf) => shelf.books);

		expect(books.find((b) => b.title === "책")?.rating).toBe(4.5);
		expect(books.find((b) => b.title === "둘")).not.toHaveProperty("rating");
		expect(books.find((b) => b.title === "셋")).not.toHaveProperty("rating");
	});
});

describe("리뷰 저장", () => {
	it("리뷰는 review 속성 하나에 저장하고 다시 쓰면 덮어쓴다", async () => {
		await bookNote({ status: "reading" });

		expect(await armarium.saveReview(PATH, "  첫 감상  ")).toEqual({ ok: true });
		expect(vault.note(PATH)?.frontmatter.review).toBe("첫 감상");
		await armarium.saveReview(PATH, "고친 감상\n둘째 줄");

		expect(vault.note(PATH)?.frontmatter.review).toBe("고친 감상\n둘째 줄");
		const book = (await armarium.listShelves()).flatMap((shelf) => shelf.books)[0];
		expect(book.review).toBe("고친 감상\n둘째 줄");
	});

	it("빈 리뷰를 저장하면 review 속성을 지운다", async () => {
		await bookNote({ status: "finished", review: "감상" });

		expect(await armarium.saveReview(PATH, "  ")).toEqual({ ok: true });

		expect(vault.note(PATH)?.frontmatter).not.toHaveProperty("review");
		const book = (await armarium.listShelves()).flatMap((shelf) => shelf.books)[0];
		expect(book).not.toHaveProperty("review");
	});

	it("책 노트가 아니면 저장하지 않는다", async () => {
		expect(await armarium.saveReview("armarium/없는 책.md", "감상")).toEqual({ ok: false, reason: "not-book-note" });
	});
});

describe("인용문 추가", () => {
	function bodyOf(path = PATH): string | undefined {
		return vault.note(path)?.body;
	}

	it("인용문을 쪽수와 함께 ## 인용 절 아래에 callout으로 쌓는다", async () => {
		await bookNote({ status: "reading" });

		expect(await armarium.addQuote(PATH, "  첫 문장  ", 14)).toEqual({ ok: true });
		await armarium.addQuote(PATH, "둘째 문장", 120);

		expect(bodyOf()).toBe("## 인용\n\n> [!quote] p. 14\n> 첫 문장\n\n> [!quote] p. 120\n> 둘째 문장\n");
	});

	it("여러 줄 인용문은 모든 줄을 callout 안에 넣고 상세 패널에서 그대로 읽는다", async () => {
		await bookNote({ status: "reading" });

		await armarium.addQuote(PATH, "첫 줄\r\n\n셋째 줄", 7);

		expect(bodyOf()).toBe("## 인용\n\n> [!quote] p. 7\n> 첫 줄\n>\n> 셋째 줄\n");
		const book = (await armarium.listShelves()).flatMap((shelf) => shelf.books)[0];
		expect(book.quotes).toEqual([{ page: 7, text: "첫 줄\n\n셋째 줄" }]);
	});

	it("YES24에서 등록한 책 노트는 ## 출처 절 앞, ## 인용 절 끝에 인용문을 넣는다", async () => {
		const yes24: SourceBook = {
			source: "yes24",
			sourceId: "23030284",
			title: "사피엔스",
			authors: ["유발 하라리"],
			translators: [],
			publisher: "김영사",
			publishedDate: "2015-11-23",
			link: "https://www.yes24.com/product/goods/23030284",
		};
		armarium = testArmarium({ vault, sources: [new MemorySource("yes24", [yes24])] });
		const registered = await armarium.registerFromSource(yes24, { status: "reading" });
		if (!registered.ok) throw new Error("등록 실패");

		await armarium.addQuote(registered.path, "첫 문장", 14);
		await armarium.addQuote(registered.path, "둘째 문장", 15);

		expect(bodyOf(registered.path)).toBe(
			"## 인용\n\n> [!quote] p. 14\n> 첫 문장\n\n> [!quote] p. 15\n> 둘째 문장\n\n" +
				"## 출처\n\n도서 정보 제공: [예스24](https://www.yes24.com/product/goods/23030284)\n",
		);
	});

	it("인용 절 밖의 본문은 바꾸지 않는다", async () => {
		const before = "앞 메모\n\n## 인용문 정리\n손으로 쓴 정리\n\n";
		const after =
			"## 생각\n\n> [!quote] p. 1\n> 절 밖의 callout\n\n### 소제목\n\n## 출처\n\n도서 정보 제공: [예스24](https://example.com)\n\n뒤 메모";
		await bookNote({ status: "finished" }, `${before}## 인용\n\n> [!quote] p. 3\n> 있던 문장\n\n\n${after}`);

		await armarium.addQuote(PATH, "새 문장", 9);

		expect(bodyOf()).toBe(`${before}## 인용\n\n> [!quote] p. 3\n> 있던 문장\n\n> [!quote] p. 9\n> 새 문장\n\n${after}`);
	});

	it("상세 패널은 ## 인용 절 안의 callout만 인용문으로 읽는다", async () => {
		await bookNote(
			{ status: "finished" },
			"> [!quote] p. 1\n> 절 앞\n\n## 인용\n\n> [!quote] p. 3\n> 셋째 쪽\n\n> [!note] 메모\n> 인용문 아님\n\n" +
				"> [!quote] 쪽수 없음\n> 쪽수 없는 문장\n\n## 출처\n\n> [!quote] p. 9\n> 절 뒤\n",
		);

		const book = (await armarium.listShelves()).flatMap((shelf) => shelf.books)[0];

		expect(book.quotes).toEqual([{ page: 3, text: "셋째 쪽" }, { text: "쪽수 없는 문장" }]);
	});

	it("인용문이 없으면 quotes 속성을 두지 않는다", async () => {
		await bookNote({ status: "finished" });

		const book = (await armarium.listShelves()).flatMap((shelf) => shelf.books)[0];

		expect(book).not.toHaveProperty("quotes");
	});

	it.each([undefined, 0, 1.5, -3])("쪽수가 %s이면 인용문을 추가하지 않는다", async (page) => {
		await bookNote({ status: "reading" });

		expect(await armarium.addQuote(PATH, "문장", page)).toEqual({ ok: false, reason: "invalid-page" });
		expect(bodyOf()).toBe("## 인용\n");
	});

	it("빈 인용문은 추가하지 않는다", async () => {
		await bookNote({ status: "reading" });

		expect(await armarium.addQuote(PATH, " \n ", 14)).toEqual({ ok: false, reason: "empty-quote" });
		expect(bodyOf()).toBe("## 인용\n");
	});

	it("## 인용 절이 없는 책 노트는 본문 끝에 인용 절을 만들어 넣는다", async () => {
		await bookNote({ status: "reading" }, "자유 메모\n");

		expect(await armarium.addQuote(PATH, "문장", 14)).toEqual({ ok: true });
		await armarium.addQuote(PATH, "둘째 문장", 15);

		expect(bodyOf()).toBe("자유 메모\n\n## 인용\n\n> [!quote] p. 14\n> 문장\n\n> [!quote] p. 15\n> 둘째 문장\n");
	});

	it("## 인용 절이 없고 ## 출처 절이 있으면 그 앞에 인용 절을 만든다", async () => {
		const attribution = "## 출처\n\n도서 정보 제공: [예스24](https://example.com)\n";
		await bookNote({ status: "reading" }, `자유 메모\n\n## 출처 메모\n\n${attribution}`);

		expect(await armarium.addQuote(PATH, "문장", 14)).toEqual({ ok: true });

		expect(bodyOf()).toBe(`자유 메모\n\n## 출처 메모\n\n## 인용\n\n> [!quote] p. 14\n> 문장\n\n${attribution}`);
	});

	it("빈 책 노트에는 인용 절만 만든다", async () => {
		await bookNote({ status: "reading" }, "");

		await armarium.addQuote(PATH, "문장", 14);

		expect(bodyOf()).toBe("## 인용\n\n> [!quote] p. 14\n> 문장\n");
	});

	it("책 노트가 아니면 추가하지 않는다", async () => {
		expect(await armarium.addQuote("armarium/없는 책.md", "문장", 14)).toEqual({ ok: false, reason: "not-book-note" });
	});
});
