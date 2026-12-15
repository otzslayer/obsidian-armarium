import { describe, expect, it } from "vitest";
import { DetailDrafts } from "../../src/ui/detail-drafts";

const SAPIENS = "armarium/사피엔스.md";
const COSMOS = "armarium/코스모스.md";

// 좁은 화면에서는 독서 상태를 바꾸거나 화면이 640px 경계를 넘으면 상세 패널을 다시 그린다. 그때 저장하지 않은
// 리뷰와 인용문을 잃지 않도록 책장이 책 경로별로 초안을 기억한다(#14).
describe("상세 패널 초안", () => {
	it("기억한 리뷰 초안이 없으면 저장된 리뷰로 채운다", () => {
		const drafts = new DetailDrafts();

		expect(drafts.review(SAPIENS, "인류의 역사.")).toBe("인류의 역사.");
		expect(drafts.review(SAPIENS, undefined)).toBe("");
	});

	it("쓰던 리뷰를 책 경로별로 되살린다", () => {
		const drafts = new DetailDrafts();
		drafts.keepReview(SAPIENS, "인류의 역사를 다시", "인류의 역사.");

		expect(drafts.review(SAPIENS, "인류의 역사.")).toBe("인류의 역사를 다시");
		expect(drafts.review(COSMOS, "별 이야기.")).toBe("별 이야기.");
	});

	it("저장된 리뷰와 같은 글은 초안으로 남기지 않아 노트에서 고친 리뷰가 보인다", () => {
		const drafts = new DetailDrafts();
		drafts.keepReview(SAPIENS, "인류의 역사를 다시", "인류의 역사.");
		drafts.keepReview(SAPIENS, "인류의 역사. ", "인류의 역사.");

		expect(drafts.review(SAPIENS, "노트에서 고친 리뷰.")).toBe("노트에서 고친 리뷰.");
	});

	it("리뷰를 저장하면 초안을 비우고 저장 결과를 돌려준다", async () => {
		const drafts = new DetailDrafts();
		drafts.keepReview(SAPIENS, "인류의 역사를 다시", "인류의 역사.");

		expect(await drafts.saveReview(SAPIENS, async () => true)).toBe(true);

		expect(drafts.review(SAPIENS, "인류의 역사를 다시")).toBe("인류의 역사를 다시");
		expect(drafts.review(SAPIENS, "노트에서 고친 리뷰.")).toBe("노트에서 고친 리뷰.");
	});

	it("리뷰를 저장하지 못하거나 저장이 던지면 초안을 남긴다", async () => {
		const drafts = new DetailDrafts();
		drafts.keepReview(SAPIENS, "인류의 역사를 다시", "인류의 역사.");

		expect(await drafts.saveReview(SAPIENS, async () => false)).toBe(false);
		await expect(drafts.saveReview(SAPIENS, () => Promise.reject(new Error("쓰지 못함")))).rejects.toThrow();

		expect(drafts.review(SAPIENS, "인류의 역사.")).toBe("인류의 역사를 다시");
	});

	it("인용문 초안은 본문과 쪽수를 책 경로별로 되살린다", () => {
		const drafts = new DetailDrafts();
		expect(drafts.quote(SAPIENS)).toEqual({ text: "", page: null });

		drafts.keepQuote(SAPIENS, { text: "인지 혁명", page: 41 });
		drafts.keepQuote(COSMOS, { text: "", page: 7 });

		expect(drafts.quote(SAPIENS)).toEqual({ text: "인지 혁명", page: 41 });
		expect(drafts.quote(COSMOS)).toEqual({ text: "", page: 7 });
	});

	it("리뷰 초안과 인용문 초안은 서로 따로 남고 비워진다", async () => {
		const drafts = new DetailDrafts();
		drafts.keepReview(SAPIENS, "인류의 역사를 다시", "인류의 역사.");
		drafts.keepQuote(SAPIENS, { text: "인지 혁명", page: 41 });

		await drafts.saveReview(SAPIENS, async () => true);

		expect(drafts.quote(SAPIENS)).toEqual({ text: "인지 혁명", page: 41 });
		expect(drafts.review(SAPIENS, "인류의 역사.")).toBe("인류의 역사.");
	});

	it("인용문을 추가하면 그 책의 인용문 초안만 비운다", async () => {
		const drafts = new DetailDrafts();
		drafts.keepReview(SAPIENS, "인류의 역사를 다시", "인류의 역사.");
		drafts.keepQuote(SAPIENS, { text: "인지 혁명", page: 41 });
		drafts.keepQuote(COSMOS, { text: "창백한 푸른 점", page: 7 });

		expect(await drafts.addQuote(SAPIENS, async () => true)).toBe(true);

		expect(drafts.quote(SAPIENS)).toEqual({ text: "", page: null });
		expect(drafts.quote(COSMOS)).toEqual({ text: "창백한 푸른 점", page: 7 });
		expect(drafts.review(SAPIENS, "인류의 역사.")).toBe("인류의 역사를 다시");
	});

	// 리뷰와 인용문 입력란은 평소 접혀 있다. 패널을 다시 그릴 때 초안이 남은 절은 입력란을 열어 쓰던 글을 보여 준다.
	it("저장하지 않은 리뷰가 있는지 책 경로별로 알려 준다", () => {
		const drafts = new DetailDrafts();
		expect(drafts.hasReview(SAPIENS)).toBe(false);

		drafts.keepReview(SAPIENS, "인류의 역사를 다시", "인류의 역사.");

		expect(drafts.hasReview(SAPIENS)).toBe(true);
		expect(drafts.hasReview(COSMOS)).toBe(false);
	});

	it("본문이나 쪽수를 적은 인용문 초안만 남은 초안으로 본다", () => {
		const drafts = new DetailDrafts();
		drafts.keepQuote(SAPIENS, { text: "", page: null });
		expect(drafts.hasQuote(SAPIENS)).toBe(false);

		drafts.keepQuote(SAPIENS, { text: "", page: 41 });
		expect(drafts.hasQuote(SAPIENS)).toBe(true);

		drafts.keepQuote(COSMOS, { text: "창백한 푸른 점", page: null });
		expect(drafts.hasQuote(COSMOS)).toBe(true);
	});

	it("인용문을 추가하지 못하거나 추가가 던지면 초안을 남긴다", async () => {
		const drafts = new DetailDrafts();
		drafts.keepQuote(SAPIENS, { text: "인지 혁명", page: 41 });

		expect(await drafts.addQuote(SAPIENS, async () => false)).toBe(false);
		await expect(drafts.addQuote(SAPIENS, () => Promise.reject(new Error("쓰지 못함")))).rejects.toThrow();

		expect(drafts.quote(SAPIENS)).toEqual({ text: "인지 혁명", page: 41 });
	});
});
