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
 * 컴포넌트가 CSS 변수로 넘긴다. 책마다 다른 높이는 bookHeightPx가 정한다.
 */
export const BOOK_BOX = {
	/** 보통 책 높이(DEFAULT_HEIGHT_MM)인 책의 화면 높이. 화면 비율(px/mm)의 기준이다. */
	heightPx: 225,
	/** 표지 폭. */
	depthPx: 150,
	/** 합성 책등 위아래 여백. */
	spinePaddingPx: 10,
	/** 저자를 함께 넣을 때 제목이 쓰는 높이의 비율. 나머지는 저자가 쓴다. */
	titleShare: 0.6,
	/** 이보다 작은 글자는 읽기 어려워 더 줄이지 않고 넘치는 부분은 말줄임표로 자른다. */
	minFontPx: 10,
} as const;

/** 책 높이를 정하지 않은 책은 보통 책 높이로 그린다. */
const DEFAULT_HEIGHT_MM = 225;
/** 보통 책 높이를 BOOK_BOX.heightPx로 그리는 비율. 두께와 높이에 같은 비율을 쓴다. */
const PX_PER_MM = BOOK_BOX.heightPx / DEFAULT_HEIGHT_MM;
const MIN_SPINE_PX = 10;
/** 전집처럼 아주 두꺼운 책이 선반 한 화면을 다 차지하지 않도록 표지 폭에서 멈춘다. */
const MAX_SPINE_PX = BOOK_BOX.depthPx;

/** 책 두께(mm)를 화면의 책등 폭(px)으로 바꾼다. */
export function spineWidthPx(thicknessMm: number): number {
	return Math.min(MAX_SPINE_PX, Math.max(MIN_SPINE_PX, Math.round(thicknessMm * PX_PER_MM)));
}

/**
 * 실제 책등 이미지의 화면 폭(px). 책 노트의 두께가 책등 이미지 비율과 맞지 않으면 이미지가 가로로 늘어나거나
 * 눌리므로, 책 높이에 이미지의 가로세로 비율을 곱해 정한다. 이미지를 아직 불러오지 않았으면 두께로 그린다.
 */
export function imageSpineWidthPx(
	heightPx: number,
	image: { width: number; height: number } | undefined,
	thicknessMm: number,
): number {
	if (!image || image.width <= 0 || image.height <= 0) return spineWidthPx(thicknessMm);
	const width = Math.round((heightPx * image.width) / image.height);
	return Math.min(MAX_SPINE_PX, Math.max(MIN_SPINE_PX, width));
}

/** 문고본보다 작은 그림책이나 화집처럼 큰 책도 선반 높이 안에서 책으로 보이도록 이 범위로 자른다. */
const MIN_HEIGHT_MM = 150;
const MAX_HEIGHT_MM = 280;

/** 책 높이(mm)를 화면의 책 높이(px)로 바꾼다. 두께와 같은 비율을 써서 책의 비례가 맞는다. */
export function bookHeightPx(heightMm: number | undefined): number {
	const mm = Math.min(MAX_HEIGHT_MM, Math.max(MIN_HEIGHT_MM, heightMm ?? DEFAULT_HEIGHT_MM));
	return Math.round(mm * PX_PER_MM);
}

/**
 * 표지 폭의 범위. 넓은 표지일수록 꽂힌 책의 뒤쪽 아래 모서리가 원근으로 더 올라가 보이므로, 최대값을 바꾸면
 * Bookshelf.svelte의 --board-depth도 다시 계산해야 한다.
 */
const MIN_COVER_PX = 100;
const MAX_COVER_PX = 200;

/**
 * 표지 면의 폭(px). 책 높이에 표지 이미지의 가로세로 비율을 곱해 표지가 잘리지도 늘어나지도 않게 한다.
 * 이미지를 아직 불러오지 않았거나 불러오지 못하면 보통 표지 폭으로 그린다.
 */
export function coverWidthPx(heightPx: number, image: { width: number; height: number } | undefined): number {
	if (!image || image.width <= 0 || image.height <= 0) return BOOK_BOX.depthPx;
	const width = Math.round((heightPx * image.width) / image.height);
	return Math.min(MAX_COVER_PX, Math.max(MIN_COVER_PX, width));
}

/** 가장 큰 책의 높이. 선반은 이 높이의 책이 잘리지 않을 만큼 높아야 한다. */
export const MAX_BOOK_HEIGHT_PX = bookHeightPx(MAX_HEIGHT_MM);

/**
 * 이보다 얇은 책은 저자를 넣으면 제목이 너무 작아지므로 제목만 넣는다. 쪽수로 추정한 300쪽짜리
 * 단행본(18mm)에도 저자가 보이도록 그보다 얇게 잡았다.
 */
const TITLE_ONLY_BELOW_MM = 15;
const MAX_FONT_PX = 15;
/** 글자 양옆에 남길 여백의 합. */
const SIDE_GAP_PX = 8;
/** 세로쓰기에서 로마자와 숫자는 옆으로 누워 한글 한 글자 높이의 6할 정도만 차지한다. */
const LATIN_EM = 0.6;

export interface SpineLayout {
	titleOnly: boolean;
	fontSizePx: number;
}

/**
 * 합성 책등의 제목 글자 크기와 저자를 넣을지를 제목 길이와 책등 폭으로 정한다.
 * hasDetails는 책에 얹을 저자가 있는지이고, 없으면 책등 높이를 모두 제목에 쓴다. heightPx는 bookHeightPx로
 * 정한 책 높이이고, 주지 않으면 보통 책 높이로 본다.
 */
export function spineLayout({
	title,
	widthPx,
	hasDetails,
	heightPx = BOOK_BOX.heightPx,
}: {
	title: string;
	widthPx: number;
	hasDetails: boolean;
	heightPx?: number;
}): SpineLayout {
	// 위아래 여백을 뺀 글자 영역의 높이.
	const textPx = heightPx - 2 * BOOK_BOX.spinePaddingPx;
	const titleOnly = !hasDetails || widthPx < TITLE_ONLY_BELOW_MM * PX_PER_MM;
	const length = [...title].reduce((sum, char) => sum + (/[\x20-\x7e]/.test(char) ? LATIN_EM : 1), 0);
	const height = titleOnly ? textPx : textPx * BOOK_BOX.titleShare;
	const widthLimit = Math.min(MAX_FONT_PX, widthPx - SIDE_GAP_PX);
	const fontSizePx = Math.max(BOOK_BOX.minFontPx, Math.min(widthLimit, Math.floor(height / Math.max(length, 1))));
	return { titleOnly, fontSizePx };
}

/**
 * 표지가 없는 책의 합성 책등 색. 도서관 서가의 천 장정 책처럼 보이도록 채도를 낮춘 장정 색 여덟 가지를 둔다.
 * 자주색, 남색, 짙은 녹색, 황토색, 모래색, 회청색, 먹색, 적갈색 순서다.
 */
const CLOTH_COLORS: readonly Rgb[] = [
	{ r: 107, g: 42, b: 46 },
	{ r: 36, g: 52, b: 79 },
	{ r: 47, g: 74, b: 58 },
	{ r: 165, g: 122, b: 53 },
	{ r: 196, g: 180, b: 146 },
	{ r: 63, g: 90, b: 115 },
	{ r: 33, g: 33, b: 38 },
	{ r: 140, g: 74, b: 50 },
];

/**
 * 표지 대표색을 아직 뽑지 못한 합성 책등의 색. 천 장정 색으로 먼저 칠하면 대표색이 나올 때 다른 색으로 바뀌어 눈에 띄므로
 * 그동안은 차분한 회갈색으로 둔다.
 */
export const PENDING_SPINE_COLOR: Rgb = { r: 120, g: 110, b: 98 };

/**
 * 표지가 없는 책의 장정 색을 제목으로 고른다. 제목의 FNV-1a 해시를 써서 다시 그려도 같은 책은 같은 색이다.
 * 실제 책의 색과는 관계없다. FNV-1a는 하위 비트가 고르지 않아 한글 제목이 한 색에 몰리므로 상위 비트를 섞은 뒤 나눈다.
 */
export function clothColor(title: string): Rgb {
	let hash = 0x811c9dc5;
	for (const char of title) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193);
	hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
	hash ^= hash >>> 13;
	return CLOTH_COLORS[(hash >>> 0) % CLOTH_COLORS.length];
}
