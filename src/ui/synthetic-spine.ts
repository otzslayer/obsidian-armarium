export interface Rgb {
	r: number;
	g: number;
	b: number;
}

/** 채널마다 상위 4비트로 묶는다. 사진 표지의 잔잔한 색 차이를 한 묶음으로 세려는 것이다. */
const CHANNEL_SHIFT = 4;
/** 이보다 투명한 픽셀은 표지 바깥의 빈 영역으로 보고 세지 않는다. */
const MIN_ALPHA = 128;

/**
 * 표지 픽셀(RGBA 바이트 배열)에서 대표색을 고른다. 모든 픽셀의 평균은 여러 색이 섞여 탁해지므로
 * 비슷한 색끼리 묶어 가장 많은 묶음의 평균색을 쓴다. 불투명한 픽셀이 없으면 undefined를 돌려준다.
 */
export function representativeColor(pixels: Uint8ClampedArray): Rgb | undefined {
	type Bucket = Rgb & { count: number };
	const buckets = new Map<number, Bucket>();
	for (let i = 0; i + 3 < pixels.length; i += 4) {
		if (pixels[i + 3] < MIN_ALPHA) continue;
		const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
		const key = ((r >> CHANNEL_SHIFT) << 8) | ((g >> CHANNEL_SHIFT) << 4) | (b >> CHANNEL_SHIFT);
		const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
		bucket.count++;
		bucket.r += r;
		bucket.g += g;
		bucket.b += b;
		buckets.set(key, bucket);
	}
	let largest: Bucket | undefined;
	for (const bucket of buckets.values()) if (!largest || bucket.count > largest.count) largest = bucket;
	if (!largest) return undefined;
	const { count, r, g, b } = largest;
	return { r: Math.round(r / count), g: Math.round(g / count), b: Math.round(b / count) };
}

/** sRGB 채널 값(0~255)을 선형 밝기로 바꾼다(WCAG 2 상대 휘도 정의). */
function linear(channel: number): number {
	const c = channel / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/**
 * 배경 위에 얹을 글자색. 상대 휘도 0.179는 검정 글자와 흰 글자의 WCAG 대비가 같아지는 지점이라
 * 이보다 밝은 배경에는 검정을, 어두운 배경에는 흰색을 쓴다.
 */
export function textColorOn({ r, g, b }: Rgb): "black" | "white" {
	const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
	return luminance > 0.179 ? "black" : "white";
}

/**
 * 3D 책 상자의 치수. 글자 배치 계산과 Bookshelf.svelte의 CSS가 같은 값을 써야 해서 여기에만 적고,
 * 컴포넌트가 CSS 변수로 넘긴다.
 */
export const BOOK_BOX = {
	heightPx: 180,
	/** 표지 폭. */
	depthPx: 120,
	/** 합성 책등 위아래 여백. */
	spinePaddingPx: 8,
	/** 저자와 출판사를 함께 넣을 때 제목이 쓰는 높이의 비율. 나머지는 저자와 출판사가 나눠 쓴다. */
	titleShare: 0.6,
	/** 이보다 작은 글자는 읽기 어려워 더 줄이지 않고 넘치는 부분은 말줄임표로 자른다. */
	minFontPx: 8,
} as const;

/** 책 높이를 보통 책 높이 225mm로 보고 두께에 같은 비율을 쓴다. */
const PX_PER_MM = BOOK_BOX.heightPx / 225;
const MIN_SPINE_PX = 8;
/** 전집처럼 아주 두꺼운 책이 선반 한 화면을 다 차지하지 않도록 표지 폭에서 멈춘다. */
const MAX_SPINE_PX = BOOK_BOX.depthPx;

/** 책 두께(mm)를 화면의 책등 폭(px)으로 바꾼다. */
export function spineWidthPx(thicknessMm: number): number {
	return Math.min(MAX_SPINE_PX, Math.max(MIN_SPINE_PX, Math.round(thicknessMm * PX_PER_MM)));
}

/** 책 높이에서 위아래 여백을 뺀 글자 영역의 높이. */
const SPINE_TEXT_PX = BOOK_BOX.heightPx - 2 * BOOK_BOX.spinePaddingPx;
/**
 * 이보다 얇은 책은 저자와 출판사를 넣으면 제목이 너무 작아지므로 제목만 넣는다. 쪽수로 추정한 300쪽짜리
 * 단행본(18mm)에도 저자가 보이도록 그보다 얇게 잡았다.
 */
const TITLE_ONLY_BELOW_MM = 15;
const MAX_FONT_PX = 12;
/** 글자 양옆에 남길 여백의 합. */
const SIDE_GAP_PX = 6;
/** 세로쓰기에서 로마자와 숫자는 옆으로 누워 한글 한 글자 높이의 6할 정도만 차지한다. */
const LATIN_EM = 0.6;

export interface SpineLayout {
	titleOnly: boolean;
	fontSizePx: number;
}

/**
 * 합성 책등의 제목 글자 크기와 저자, 출판사를 넣을지를 제목 길이와 책등 폭으로 정한다.
 * hasDetails는 책에 얹을 저자나 출판사가 있는지이고, 없으면 책등 높이를 모두 제목에 쓴다.
 */
export function spineLayout({
	title,
	widthPx,
	hasDetails,
}: {
	title: string;
	widthPx: number;
	hasDetails: boolean;
}): SpineLayout {
	const titleOnly = !hasDetails || widthPx < TITLE_ONLY_BELOW_MM * PX_PER_MM;
	const length = [...title].reduce((sum, char) => sum + (/[\x20-\x7e]/.test(char) ? LATIN_EM : 1), 0);
	const height = titleOnly ? SPINE_TEXT_PX : SPINE_TEXT_PX * BOOK_BOX.titleShare;
	const widthLimit = Math.min(MAX_FONT_PX, widthPx - SIDE_GAP_PX);
	const fontSizePx = Math.max(BOOK_BOX.minFontPx, Math.min(widthLimit, Math.floor(height / Math.max(length, 1))));
	return { titleOnly, fontSizePx };
}

/** 표지가 없거나 표지를 불러오지 못한 책의 합성 책등 색. 어느 테마에서도 책으로 보이는 차분한 회청색이다. */
export const DEFAULT_SPINE_COLOR: Rgb = { r: 94, g: 104, b: 120 };
