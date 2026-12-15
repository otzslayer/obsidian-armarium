import { describe, expect, it } from "vitest";
import {
	bookHeightPx,
	clothColor,
	coverWidthPx,
	imageSpineWidthPx,
	representativeColor,
	spineLayout,
	textColorOn,
} from "../../src/ui/synthetic-spine";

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
	it("폭이 15px(두께 15mm)보다 좁은 책에는 제목만 넣는다", () => {
		expect(spineLayout({ title: "모순", widthPx: 14, hasDetails: true }).titleOnly).toBe(true);
		expect(spineLayout({ title: "모순", widthPx: 15, hasDetails: true }).titleOnly).toBe(false);
	});

	it("짧은 제목은 두꺼운 책에서 15px까지 키우고 책이 얇으면 폭에 맞춰 줄인다", () => {
		expect(spineLayout({ title: "모순", widthPx: 50, hasDetails: true }).fontSizePx).toBe(15);
		expect(spineLayout({ title: "모순", widthPx: 20, hasDetails: true }).fontSizePx).toBe(12);
	});

	it("제목이 길면 글자 크기를 줄이되 10px 아래로는 줄이지 않는다", () => {
		expect(spineLayout({ title: "가".repeat(10), widthPx: 50, hasDetails: true }).fontSizePx).toBe(12);
		expect(spineLayout({ title: "가".repeat(20), widthPx: 50, hasDetails: true }).fontSizePx).toBe(10);
		expect(spineLayout({ title: "모순", widthPx: 10, hasDetails: true }).fontSizePx).toBe(10);
	});

	it("옆으로 눕는 로마자는 한글보다 짧게 세어 같은 글자 수의 한글보다 크게 쓴다", () => {
		expect(spineLayout({ title: "Clean Architecture", widthPx: 50, hasDetails: true }).fontSizePx).toBe(11);
		expect(spineLayout({ title: "가".repeat(18), widthPx: 50, hasDetails: true }).fontSizePx).toBe(10);
	});

	it("저자가 없는 책은 두꺼워도 책등 높이를 모두 제목에 쓴다", () => {
		expect(spineLayout({ title: "가".repeat(15), widthPx: 50, hasDetails: false })).toEqual({
			titleOnly: true,
			fontSizePx: 13,
		});
		expect(spineLayout({ title: "가".repeat(15), widthPx: 50, hasDetails: true })).toEqual({
			titleOnly: false,
			fontSizePx: 10,
		});
	});

	it("낮은 책은 글자 영역이 줄어 제목 글자를 작게 쓴다", () => {
		const title = "가".repeat(14);
		expect(spineLayout({ title, widthPx: 50, hasDetails: false }).fontSizePx).toBe(14);
		expect(spineLayout({ title, widthPx: 50, hasDetails: false, heightPx: 180 }).fontSizePx).toBe(11);
	});

	it("제목만 넣는 책은 책등 높이를 모두 제목에 쓴다", () => {
		expect(spineLayout({ title: "가".repeat(15), widthPx: 14, hasDetails: true })).toEqual({
			titleOnly: true,
			fontSizePx: 10,
		});
		expect(spineLayout({ title: "가".repeat(15), widthPx: 15, hasDetails: true })).toEqual({
			titleOnly: false,
			fontSizePx: 10,
		});
	});
});

describe("책 높이", () => {
	it("높이를 모르는 책은 보통 책 높이 225mm로 그린다", () => {
		expect(bookHeightPx(undefined)).toBe(225);
	});

	it("책 높이(mm)를 두께와 같은 비율로 화면 높이(px)로 바꾼다", () => {
		expect(bookHeightPx(215)).toBe(215);
		expect(bookHeightPx(244)).toBe(244);
	});

	it("아주 작은 책과 아주 큰 책은 선반 높이 안에 들도록 자른다", () => {
		expect(bookHeightPx(100)).toBe(150);
		expect(bookHeightPx(400)).toBe(280);
	});
});

describe("책등 이미지 폭", () => {
	it("책등 이미지 크기를 모르면 책 두께로 그린다", () => {
		expect(imageSpineWidthPx(225, undefined, 20)).toBe(20);
	});

	it("책등이 늘어나지 않도록 책 높이에 책등 이미지의 가로세로 비율을 곱한다", () => {
		// 데미안: 책 노트 두께는 20mm지만 책등 이미지는 19×400이다.
		expect(imageSpineWidthPx(225, { width: 19, height: 400 }, 20)).toBe(11);
		expect(imageSpineWidthPx(235, { width: 33, height: 400 }, 35)).toBe(19);
	});

	it("아주 얇거나 두꺼운 책등은 두께와 같은 범위로 자른다", () => {
		expect(imageSpineWidthPx(225, { width: 5, height: 400 }, 20)).toBe(10);
		expect(imageSpineWidthPx(225, { width: 400, height: 400 }, 20)).toBe(150);
	});
});

describe("표지 폭", () => {
	it("표지 이미지 크기를 모르면 보통 표지 폭 150px로 그린다", () => {
		expect(coverWidthPx(225, undefined)).toBe(150);
	});

	it("표지가 잘리지 않도록 책 높이에 표지 이미지의 가로세로 비율을 곱한다", () => {
		// 신국판(152×225mm) 표지를 두 배 크기로 받은 이미지
		expect(coverWidthPx(225, { width: 304, height: 450 })).toBe(152);
		expect(coverWidthPx(188, { width: 128, height: 188 })).toBe(128);
	});

	it("아주 좁거나 넓은 표지는 선반 안에서 책으로 보이도록 자른다", () => {
		expect(coverWidthPx(225, { width: 50, height: 450 })).toBe(100);
		expect(coverWidthPx(225, { width: 450, height: 450 })).toBe(200);
	});
});

describe("표지 없는 책의 천 장정 색", () => {
	it("같은 제목에는 다시 그려도 같은 색을 고른다", () => {
		expect(clothColor("코스모스")).toEqual(clothColor("코스모스"));
	});

	it("제목이 다르면 여러 가지 색이 섞여 한 가지 색으로 칠하지 않는다", () => {
		const titles = [
			"작별하지 않는다",
			"불편한 편의점",
			"모순",
			"호모 데우스",
			"총, 균, 쇠",
			"코스모스",
			"이기적 유전자",
			"오브젝트",
			"리팩터링 2판",
			"단위 테스트",
		];
		const colors = new Set(titles.map((title) => JSON.stringify(clothColor(title))));

		expect(colors.size).toBeGreaterThanOrEqual(5);
	});
});
