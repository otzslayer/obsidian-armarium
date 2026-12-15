import { describe, expect, it } from "vitest";
import { representativeColor, spineLayout, textColorOn } from "../../src/ui/synthetic-spine";

/** [r, g, b, a] 픽셀 목록을 canvas getImageData와 같은 RGBA 바이트 배열로 바꾼다. */
function pixels(...rgba: [number, number, number, number][]): Uint8ClampedArray {
	return new Uint8ClampedArray(rgba.flat());
}

describe("표지 대표색", () => {
	it("비슷한 색이 가장 많은 묶음의 평균색을 고른다", () => {
		const cover = pixels([200, 10, 10, 255], [204, 12, 8, 255], [198, 8, 12, 255], [0, 0, 255, 255]);

		expect(representativeColor(cover)).toEqual({ r: 201, g: 10, b: 10 });
	});

	it("투명한 픽셀은 세지 않는다", () => {
		const cover = pixels([255, 255, 255, 0], [255, 255, 255, 0], [255, 255, 255, 0], [30, 60, 90, 255]);

		expect(representativeColor(cover)).toEqual({ r: 30, g: 60, b: 90 });
	});

	it("불투명한 픽셀이 없으면 대표색이 없다", () => {
		expect(representativeColor(pixels([0, 0, 0, 0]))).toBeUndefined();
		expect(representativeColor(pixels())).toBeUndefined();
	});
});

describe("합성 책등 글자색", () => {
	it.each([
		["흰색", "black", { r: 255, g: 255, b: 255 }],
		["노란색", "black", { r: 255, g: 220, b: 0 }],
		["밝은 하늘색", "black", { r: 160, g: 200, b: 230 }],
		["검은색", "white", { r: 0, g: 0, b: 0 }],
		["남색", "white", { r: 20, g: 30, b: 90 }],
		["짙은 빨간색", "white", { r: 150, g: 20, b: 30 }],
	])("%s 배경에는 %s 글자를 쓴다", (_name, expected, background) => {
		expect(textColorOn(background)).toBe(expected);
	});
});

describe("합성 책등 글자 배치", () => {
	it("폭이 16px보다 좁은 책에는 제목만 넣는다", () => {
		expect(spineLayout("모순", 15).titleOnly).toBe(true);
		expect(spineLayout("모순", 16).titleOnly).toBe(false);
	});

	it("짧은 제목은 두꺼운 책에서 12px까지 키우고 책이 얇으면 폭에 맞춰 줄인다", () => {
		expect(spineLayout("모순", 40).fontSizePx).toBe(12);
		expect(spineLayout("모순", 16).fontSizePx).toBe(10);
	});

	it("제목이 길면 글자 크기를 줄이되 8px 아래로는 줄이지 않는다", () => {
		expect(spineLayout("가".repeat(10), 40).fontSizePx).toBe(9);
		expect(spineLayout("가".repeat(20), 40).fontSizePx).toBe(8);
		expect(spineLayout("모순", 8).fontSizePx).toBe(8);
	});

	it("옆으로 눕는 로마자는 한글보다 짧게 세어 같은 글자 수의 한글보다 크게 쓴다", () => {
		expect(spineLayout("Clean Architecture", 40).fontSizePx).toBe(9);
		expect(spineLayout("가".repeat(18), 40).fontSizePx).toBe(8);
	});

	it("제목만 넣는 책은 책등 높이를 모두 제목에 쓴다", () => {
		expect(spineLayout("가".repeat(15), 15)).toEqual({ titleOnly: true, fontSizePx: 9 });
	});
});
