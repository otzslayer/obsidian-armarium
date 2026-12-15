import { describe, expect, it } from "vitest";
import { PREVIEW_SHELVES } from "../../preview/fixtures";

// 책장은 꺼낸 책을 책 노트 경로로 찾는다. 미리보기 자료에서 경로가 겹치면 두 책이 함께 꺼내진다(#10).
describe("미리보기 자료", () => {
	it("선반 전체에서 책 노트 경로가 겹치지 않는다", () => {
		const paths = PREVIEW_SHELVES.flatMap((shelf) => shelf.books.map((book) => book.path));
		const duplicates = paths.filter((path, index) => paths.indexOf(path) !== index);

		expect(duplicates).toEqual([]);
	});
});
