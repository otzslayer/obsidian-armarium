import { describe, expect, it } from "vitest";
import { whileBusy } from "../../src/ui/while-busy";

// 상세 패널의 버튼은 저장이나 삭제가 끝날 때까지 막혀 있다가, 실패하거나 던져도 다시 풀려야 한다.
describe("작업 중 표시", () => {
	it("작업하는 동안 켜 두었다가 끝나면 끄고 작업의 결과를 돌려준다", async () => {
		const seen: boolean[] = [];
		const result = await whileBusy(
			(busy) => seen.push(busy),
			async () => {
				expect(seen).toEqual([true]);
				return "저장함";
			},
		);

		expect(result).toBe("저장함");
		expect(seen).toEqual([true, false]);
	});

	it("작업이 던져도 끄고 그 오류를 그대로 던진다", async () => {
		const seen: boolean[] = [];
		const failure = new Error("쓰지 못함");

		await expect(
			whileBusy(
				(busy) => seen.push(busy),
				() => Promise.reject(failure),
			),
		).rejects.toBe(failure);
		expect(seen).toEqual([true, false]);
	});
});
