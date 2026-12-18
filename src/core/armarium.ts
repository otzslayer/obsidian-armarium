import { categoryList } from "./categories";
import { errorMessage } from "./error-message";
import { AUTO_TAG_COUNT, type BookSummary, type CategoryAndTags, type ClaudePort } from "./claude-port";
import type { Binding, BookCandidate, DetailOptions, MetadataSourcePort, SourceBook } from "./metadata-source";
import type { Frontmatter, NoteFile, VaultPort } from "./vault-port";

const BOOK_FOLDER = "armarium";
const QUOTE_SECTION = "## 인용\n";
const ATTRIBUTION_HEADING = "## 출처";

/** 책장에 놓이는 책 노트인지. 책 노트는 armarium 폴더 바로 아래의 Markdown 파일이다. */
export function isBookNotePath(path: string): boolean {
	return (
		path.startsWith(`${BOOK_FOLDER}/`) && path.endsWith(".md") && !path.slice(BOOK_FOLDER.length + 1).includes("/")
	);
}

export type ReadingStatus = "want-to-read" | "purchased" | "reading" | "finished" | "abandoned";

/** 지금 회차의 시작일과 종료일을 남기는 독서 상태인지. 읽고 싶음과 구매함은 아직 회차가 없다. */
export function hasReadingDates(status: ReadingStatus): boolean {
	return status !== "want-to-read" && status !== "purchased";
}

/** 등록할 때 고르는 독서 상태와 지금 회차의 날짜. */
export interface ReadingInput {
	status: ReadingStatus;
	startDate?: string;
	endDate?: string;
}

export interface ManualBookInput extends ReadingInput {
	title: string;
	authors: string[];
	publisher: string;
	publishedDate: string;
	pages?: number;
	isbn?: string;
}

/** 책 노트에 남기는 책 정보. 직접 입력과 출처 등록이 같은 속성 이름을 쓰도록 한곳에서 속성으로 바꾼다. */
type BookFields = Pick<ManualBookInput, "title" | "authors" | "publisher" | "publishedDate" | "pages" | "isbn"> &
	Partial<
		Pick<
			SourceBook,
			| "subtitle"
			| "translators"
			| "language"
			| "originalTitle"
			| "description"
			| "toc"
			| "category"
			| "coverUrl"
			| "spineUrl"
			| "thickness"
			| "height"
			| "binding"
		>
	> & { yes24Id?: string };

/** 책 노트에서 독서 상태를 바꾸는 명령. */
export type ReadingAction = "purchase" | "start-reading" | "finish" | "abandon" | "start-rereading";

/** 명령을 쓴 뒤의 독서 상태. */
const READING_ACTION_STATUS: Record<ReadingAction, ReadingStatus> = {
	purchase: "purchased",
	"start-reading": "reading",
	finish: "finished",
	abandon: "abandoned",
	"start-rereading": "reading",
};

/**
 * 명령마다 쓸 수 있는 지금 독서 상태. 끝난 회차에 읽기 시작을 쓰면 그 회차의 시작일을 덮어쓰므로
 * 다 읽음과 중단에서는 다시 읽기 시작만 쓴다. 읽고 싶음이나 구매함에서 바로 끝내면 종료일만 남는다.
 * 빌려 읽는 책은 구매함을 거치지 않으므로 읽고 싶음에서도 바로 읽기 시작할 수 있다.
 */
const READING_ACTION_FROM: Record<ReadingAction, ReadingStatus[]> = {
	purchase: ["want-to-read"],
	"start-reading": ["want-to-read", "purchased"],
	finish: ["want-to-read", "purchased", "reading"],
	abandon: ["want-to-read", "purchased", "reading"],
	"start-rereading": ["finished", "abandoned"],
};

function isReadingStatus(value: unknown): value is ReadingStatus {
	return (SHELF_ORDER as unknown[]).includes(value);
}

/** 책 노트의 status 값으로 이 명령을 쓸 수 있는지. 명령 목록에서 쓸 수 없는 명령을 감출 때도 쓴다. */
export function canApplyReadingAction(status: unknown, action: ReadingAction): boolean {
	return isReadingStatus(status) && READING_ACTION_FROM[action].includes(status);
}

/** 현재 쪽수는 읽는 중인 책에만 쓴다. 명령 목록에서 현재 쪽수 저장을 감출 때도 쓴다. */
export function canSaveCurrentPage(status: unknown): boolean {
	return status === "reading";
}

export type ReadingActionResult =
	| { ok: true; status: ReadingStatus }
	/** status는 책 노트의 독서 상태이고, 없거나 정해진 값이 아니면 속성을 두지 않는다. */
	| { ok: false; reason: "not-allowed"; status?: ReadingStatus }
	| { ok: false; reason: "not-book-note" };

/** 책 노트가 아니거나 볼트에 없는 경로에 명령을 쓰면 돌려주는 결과. */
const NOT_BOOK_NOTE = { ok: false, reason: "not-book-note" } as const;

export type DeleteBookResult = { ok: true } | { ok: false; reason: "not-book-note" };

/** favorite는 바꾼 뒤의 값이다. */
export type FavoriteResult = { ok: true; favorite: boolean } | { ok: false; reason: "not-book-note" };

export type CurrentPageResult = { ok: true } | { ok: false; reason: "not-book-note" | "not-reading" | "invalid-page" };

/** 평점의 범위와 단위. 상세 패널도 이 값으로 별을 그린다. */
export const RATING = { min: 0.5, max: 5, step: 0.5 } as const;

/** 평점은 다 읽음이나 중단인 책에만 매긴다. 상세 패널에서 평점 입력을 감출 때도 쓴다. */
export function canRate(status: unknown): boolean {
	return status === "finished" || status === "abandoned";
}

/** 0.5부터 5.0까지 0.5 단위인 평점인지. */
export function isRating(value: unknown): value is number {
	return (
		typeof value === "number" && value >= RATING.min && value <= RATING.max && Number.isInteger(value / RATING.step)
	);
}

export type RatingResult = { ok: true } | { ok: false; reason: "not-book-note" | "not-rateable" | "invalid-rating" };

export type QuoteResult = { ok: true } | { ok: false; reason: "not-book-note" | "invalid-page" | "empty-quote" };

export type ReviewResult = { ok: true } | { ok: false; reason: "not-book-note" };

export type RegisterResult =
	/** categoryAndTagsError는 Claude 호출이 실패해 카테고리와 태그 없이 등록했을 때의 사유다. */
	| { ok: true; path: string; categoryAndTagsError?: string }
	| { ok: false; reason: "duplicate-isbn"; existingPath: string }
	| { ok: false; reason: "invalid-title" };

/**
 * 선반마다 최근인 책부터 놓을 때 비교하는 날짜 속성. 키 순서가 책장 첫 선반부터의 순서이고
 * 지금 읽는 책, 다음에 읽을 수 있는 이미 산 책을 먼저 보여 준다. Record라서 독서 상태가 늘면 선반을 빠뜨린 채로 컴파일되지 않는다.
 */
const SHELF_SORT_DATE: Record<ReadingStatus, string> = {
	reading: "start_date",
	purchased: "created",
	"want-to-read": "created",
	finished: "end_date",
	abandoned: "end_date",
};
const SHELF_ORDER = Object.keys(SHELF_SORT_DATE) as ReadingStatus[];

/** 책장이 그릴 책등. 실제 책등 이미지가 있으면 그 이미지를, 없으면 표지 색과 책 정보로 만든 합성 책등을 쓴다. */
export type SpineChoice = { kind: "image"; url: string } | { kind: "synthetic" };

/** 카테고리와 태그 다시 만들기의 결과. addedTags는 이번에 새로 더한 태그만 담는다. */
export type RegenerateResult =
	{ ok: true; category?: string; addedTags: string[] } | { ok: false; reason: "not-book-note" };

/**
 * 책 높이 채우기의 결과. filled는 높이를 채운 책, noHeight는 YES24도 높이를 모르는 책, failed는 상세 조회가
 * 실패한 책의 수다. firstError는 실패한 책이 있을 때 처음 받은 오류 문구다.
 */
export interface FillBookHeightsResult {
	filled: number;
	noHeight: number;
	failed: number;
	firstError?: string;
}

/**
 * 양장본 표시 채우기의 결과. filled는 양장본으로 표시한 책, unmarked는 YES24에서 양장 표기를 찾지 못한 책의 수다.
 * failed와 firstError는 FillBookHeightsResult와 같다.
 */
export interface FillHardcoversResult {
	filled: number;
	unmarked: number;
	failed: number;
	firstError?: string;
}

/** 독서 기록 한 회차. 모르는 날짜는 속성을 두지 않는다. */
export interface ReadingRecord {
	startDate?: string;
	endDate?: string;
}

/** 책 노트의 인용 절에 쌓인 인용문 하나. 손으로 쓴 callout에 쪽수가 없으면 page를 두지 않는다. */
export interface Quote {
	page?: number;
	text: string;
}

export interface ShelfBook {
	path: string;
	title: string;
	status: ReadingStatus;
	/** 즐겨찾기한 책이면 true. 아니면 속성을 두지 않는다. */
	favorite?: true;
	/** 합성 책등과 상세 패널에 보이는 저자. 저자가 없으면 속성을 두지 않는다. */
	authors?: string[];
	/** 아래 상세 패널 값도 비어 있으면 속성을 두지 않는다. */
	translators?: string[];
	originalTitle?: string;
	category?: string;
	tags?: string[];
	/** 독서 기록. 지난 회차부터 지금 회차 순서이고 읽고 싶음이나 구매함인 책에는 지금 회차가 없다. */
	readings: ReadingRecord[];
	/** 합성 책등의 배경색을 뽑을 표지 이미지 주소. */
	coverUrl?: string;
	spine: SpineChoice;
	/** 책 두께(mm). 책 노트에 두께가 없으면 쪽수로 추정한 값이다. */
	thickness: number;
	/** 책 높이(mm). 책 노트에 높이가 없으면 속성을 두지 않고, 책장은 보통 책 높이로 그린다. */
	height?: number;
	/** 양장본이면 hardcover. 다른 값이거나 비어 있으면 속성을 두지 않고, 책장은 종이 표지로 그린다. */
	binding?: Binding;
	/** 평점. 비어 있거나 규칙에 맞지 않으면 속성을 두지 않는다. */
	rating?: number;
	review?: string;
	/** 인용 절에 쌓인 순서대로 놓은 인용문. */
	quotes?: Quote[];
	/** 읽는 중인 책에서 현재 쪽수를 쪽수로 나눈 0~1 값. 둘 중 하나라도 없으면 속성을 두지 않는다. */
	progress?: number;
}

/** 책장이 책을 선반으로 나누는 기준. */
export type ShelfBasis = "status" | "category" | "tag";

const SHELF_BASES: readonly ShelfBasis[] = ["status", "category", "tag"];

/** 설정 파일에 남은 값이 선반 기준인지. 손으로 고친 설정 파일도 있어 다시 확인한다. */
export function isShelfBasis(value: unknown): value is ShelfBasis {
	return (SHELF_BASES as unknown[]).includes(value);
}

/** 선반은 basis로 어느 기준의 선반인지 가린다. */
export interface StatusShelf {
	basis: "status";
	status: ReadingStatus;
	books: ShelfBook[];
}

/** 카테고리 선반. category가 null이면 카테고리가 빈 책을 모은 미분류 선반이다. */
export interface CategoryShelf {
	basis: "category";
	category: string | null;
	books: ShelfBook[];
}

/** 태그 선반. tag가 null이면 태그가 하나도 없는 책을 모은 선반이다. */
export interface TagShelf {
	basis: "tag";
	tag: string | null;
	books: ShelfBook[];
}

export type Shelf = StatusShelf | CategoryShelf | TagShelf;

/** 즐겨찾기한 책을 모은 선반. 선반 기준과 관계없이 책장 맨 위에 놓인다. */
export interface FavoriteShelf {
	basis: "favorite";
	books: ShelfBook[];
}

/** 책장이 그리는 선반. 선반 기준으로 나눈 선반에 즐겨찾기 선반을 더한 것이다. */
export type ShownShelf = FavoriteShelf | Shelf;

export interface ArmariumDeps {
	vault: VaultPort;
	/** 검색할 순서대로 놓은 출처. */
	sources: MetadataSourcePort[];
	claude: ClaudePort;
	/**
	 * 설정에서 편집한 카테고리 목록. 출처가 카테고리를 주지 않은 책은 Claude가 이 목록에서 고른다(ADR-0002).
	 * 핵심 모듈이 공백과 중복을 정리하고, 비어 있으면 기본 목록을 쓴다.
	 */
	categories: () => string[];
	/** 오늘 날짜를 로컬 기준 YYYY-MM-DD로 돌려준다. */
	today: () => string;
}

/** YES24 약관은 데이터를 보여 주는 곳에 출처와 상품 상세 페이지 링크를 함께 요구한다. */
function yes24Attribution(link: string): string {
	return `${ATTRIBUTION_HEADING}\n\n도서 정보 제공: [예스24](${link})\n`;
}

/** 하이픈과 공백을 빼고 체크 숫자 x를 대문자로 바꾼다. 비어 있으면 빈 문자열을 돌려준다. */
export function normalizeIsbn(isbn: string | undefined): string {
	return (isbn ?? "").replace(/[\s-]/g, "").toUpperCase();
}

/** 출간일은 출처가 아는 만큼 YYYY, YYYY-MM, YYYY-MM-DD 가운데 하나로 남긴다. 다른 형식은 버린다. */
function sourceDate(date: string): string {
	return /^\d{4}(-\d{2}(-\d{2})?)?$/.test(date.trim()) ? date.trim() : "";
}

/** 언어는 ISO 639-1 두 글자로 남긴다. zh-CN 같은 지역 표시는 떼고, 두 글자가 아니면 버린다. */
function sourceLanguage(language: string | undefined): string | undefined {
	const code = (language ?? "").trim().split("-")[0].toLowerCase();
	return /^[a-z]{2}$/.test(code) ? code : undefined;
}

/** 두께와 책 높이(mm)는 0보다 큰 유한한 수만 쓴다. YES24는 두께를 모르는 책에 0을 주기도 한다. */
function isSizeMm(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** 책 노트의 제본은 hardcover만 쓴다. 출처와 손으로 적은 값에 같은 기준을 쓴다. */
function isHardcover(value: unknown): value is Binding {
	return value === "hardcover";
}

/** Obsidian 속성 패널의 체크박스가 남기는 true만 즐겨찾기로 본다. */
function isFavorite(frontmatter: Frontmatter): boolean {
	return frontmatter.favorite === true;
}

/** 쪽수의 최솟값과 단위. 쪽수를 받는 입력란과 알림 문구도 이 값을 쓴다. */
export const PAGE = { min: 1, step: 1 } as const;

/** 쪽수는 양의 정수만 쓴다. 출처가 0이나 소수를 주기도 하고 직접 입력이 잘못될 수도 있다. */
export function isPageCount(value: unknown): value is number {
	return typeof value === "number" && Number.isInteger(value / PAGE.step) && value >= PAGE.min;
}

/**
 * 저장소의 YES24 응답 표본에서 일반 단행본은 쪽당 0.055~0.068mm였다. 양장본과 그림책은 이보다 두꺼워
 * 추정값이 실제보다 얇게 나온다. 쪽수도 모르는 책은 흔한 단행본 두께로 놓는다.
 */
const MM_PER_PAGE = 0.06;
const DEFAULT_THICKNESS_MM = 20;

/** 책 노트의 두께(mm)를 쓰고, 없으면 쪽수로 추정한다. 추정값은 0.1mm 단위로 반올림한다. */
function shelfThickness(frontmatter: Frontmatter): number {
	if (isSizeMm(frontmatter.thickness)) return frontmatter.thickness;
	if (isPageCount(frontmatter.pages)) return Math.round(frontmatter.pages * MM_PER_PAGE * 10) / 10;
	return DEFAULT_THICKNESS_MM;
}

/** 태그는 영어 kebab-case로만 남긴다. */
const TAG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Claude가 만든 태그에서 앞의 #과 공백을 떼고 소문자로 바꾼 뒤 kebab-case가 아닌 태그와 중복을 버린다. */
function autoTags(tags: string[]): string[] {
	const normalized = tags
		.map((tag) => tag.trim().replace(/^#/, "").toLowerCase())
		.filter((tag) => TAG_PATTERN.test(tag));
	return [...new Set(normalized)].slice(0, AUTO_TAG_COUNT.max);
}

/** Obsidian 파일 이름과 링크에서 쓸 수 없는 문자를 공백으로 바꾸고 공백을 하나로 줄인다. */
function toFileName(text: string): string {
	return text
		.replace(/[\\/:*?"<>|#^[\]]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/** 책 노트의 날짜 속성 값을 YYYY-MM-DD로 바꾼다. 비었거나 날짜가 아니면 undefined를 돌려준다. */
function toDateString(value: unknown): string | undefined {
	// YAML 날짜는 UTC 자정으로 읽히므로 ISO 문자열의 앞 열 자리가 적힌 날짜와 같다.
	if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value.toISOString().slice(0, 10);
	if (typeof value !== "string") return undefined;
	const date = value.trim();
	return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
}

/**
 * 독서 기록을 past_readings 한 줄과 같은 `2023-01-01 ~ 2023-02-10` 꼴로 적는다.
 * 비어 있는 날짜는 그쪽만 비워 `~ 2023-02-10`처럼 남긴다. 상세 패널도 이 표기를 쓴다.
 */
export function formatReadingRecord(record: ReadingRecord): string {
	return `${record.startDate ?? ""} ~ ${record.endDate ?? ""}`.trim();
}

/** 지금 회차의 날짜를 지난 독서 기록 한 줄로 바꾼다. */
function pastReading(frontmatter: Frontmatter): string {
	return formatReadingRecord(readingRecord(toDateString(frontmatter.start_date), toDateString(frontmatter.end_date)));
}

/** 날짜가 있는 쪽만 담은 독서 기록. */
function readingRecord(startDate: string | undefined, endDate: string | undefined): ReadingRecord {
	const record: ReadingRecord = {};
	if (startDate) record.startDate = startDate;
	if (endDate) record.endDate = endDate;
	return record;
}

const PAST_READING_PATTERN = /^(\d{4}-\d{2}-\d{2})?\s*~\s*(\d{4}-\d{2}-\d{2})?$/;

/** pastReading이 남긴 한 줄을 독서 기록으로 읽는다. 손으로 고쳐 형식이 깨진 줄은 undefined를 돌려준다. */
function parsePastReading(line: string): ReadingRecord | undefined {
	const match = PAST_READING_PATTERN.exec(line);
	return match ? readingRecord(match[1], match[2]) : undefined;
}

/** 지난 회차 다음에 지금 회차를 놓는다. 읽고 싶음과 구매함은 아직 지금 회차가 없다. */
function readingsOf(frontmatter: Frontmatter, status: ReadingStatus): ReadingRecord[] {
	const past = textList(frontmatter.past_readings)
		.map(parsePastReading)
		.filter((record): record is ReadingRecord => record !== undefined);
	if (!hasReadingDates(status)) return past;
	return [...past, readingRecord(toDateString(frontmatter.start_date), toDateString(frontmatter.end_date))];
}

/** title 속성이 비어 있으면 확장자를 뺀 파일 이름을 제목으로 쓴다. YAML이 숫자로 읽은 제목은 문자열로 바꾼다. */
function bookTitle(note: NoteFile): string {
	const title = note.frontmatter.title;
	if ((typeof title === "string" && title.trim()) || typeof title === "number") return String(title);
	return note.path.slice(note.path.lastIndexOf("/") + 1).replace(/\.md$/, "");
}

/** 앞뒤 공백을 뗀 글자 속성 값. 글자가 아니거나 비어 있으면 undefined를 돌려준다. */
function textOf(value: unknown): string | undefined {
	return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/** 속성 패널에서 목록 대신 글자 하나로 고쳐 적은 값도 목록으로 읽는다. 빈 값은 버린다. */
function textList(value: unknown): string[] {
	return (Array.isArray(value) ? value : [value]).map(textOf).filter((v): v is string => v !== undefined);
}

/** Claude에 넘길 책 정보를 책 노트 속성에서 읽는다. 리뷰와 인용문은 BookSummary에 자리가 없어 넘어가지 않는다. */
function summaryOf(note: NoteFile): BookSummary {
	const fm = note.frontmatter;
	return {
		title: bookTitle(note),
		authors: textList(fm.author),
		category: textOf(fm.category),
		description: textOf(fm.description),
		toc: textOf(fm.toc),
	};
}

/** 책 노트 속성을 책장에 놓을 책으로 바꾼다. 손으로 고친 속성도 있어 값의 형식을 다시 확인한다. */
function shelfBookOf(note: NoteFile, status: ReadingStatus): ShelfBook {
	const { spine, author, cover, translator, original_title, category, tags } = note.frontmatter;
	const spineUrl = textOf(spine);
	const book: ShelfBook = {
		path: note.path,
		title: bookTitle(note),
		status,
		spine: spineUrl ? { kind: "image", url: spineUrl } : { kind: "synthetic" },
		thickness: shelfThickness(note.frontmatter),
		readings: readingsOf(note.frontmatter, status),
	};
	const authors = textList(author);
	if (authors.length > 0) book.authors = authors;
	const translators = textList(translator);
	if (translators.length > 0) book.translators = translators;
	const originalTitle = textOf(original_title);
	if (originalTitle) book.originalTitle = originalTitle;
	const categoryName = textOf(category);
	if (categoryName) book.category = categoryName;
	// 손으로 같은 태그를 두 번 적은 책 노트도 있어 읽을 때만 중복을 뺀다. 책 노트는 그대로 둔다.
	const tagList = [...new Set(textList(tags))];
	if (tagList.length > 0) book.tags = tagList;
	const coverUrl = textOf(cover);
	if (coverUrl) book.coverUrl = coverUrl;
	const { height, pages, current_page, rating, review } = note.frontmatter;
	if (isSizeMm(height)) book.height = height;
	const binding = textOf(note.frontmatter.binding);
	if (isHardcover(binding)) book.binding = binding;
	if (isFavorite(note.frontmatter)) book.favorite = true;
	if (isRating(rating)) book.rating = rating;
	const reviewText = textOf(review);
	if (reviewText) book.review = reviewText;
	const quotes = quotesOf(note.body);
	if (quotes.length > 0) book.quotes = quotes;
	// 현재 쪽수는 읽는 중인 책에만 쓴다. 손으로 쪽수보다 크게 적었으면 다 읽은 만큼으로 본다.
	if (status === "reading" && isPageCount(pages) && isPageCount(current_page)) {
		book.progress = Math.min(1, current_page / pages);
	}
	return book;
}

const QUOTE_HEADING = QUOTE_SECTION.trimEnd();
/** 인용 절은 다음 #이나 ## 제목에서 끝난다. ### 이하 제목은 절 안에 둔다. */
const SECTION_END_PATTERN = /^#{1,2}\s/;
const QUOTE_CALLOUT_PATTERN = /^>\s*\[!quote\][+-]?\s*(.*)$/i;
const QUOTE_PAGE_PATTERN = /^p\.\s*(\d+)$/;

/** 본문의 줄마다 줄바꿈을 뗀 글자와 그 줄의 시작 위치, 줄바꿈까지 센 길이를 차례로 낸다. */
function* bodyLines(body: string): Generator<{ text: string; offset: number; length: number }> {
	let offset = 0;
	for (const line of body.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
		yield { text: line.replace(/\r?\n$/, ""), offset, length: line.length };
		offset += line.length;
	}
}

/** 본문에서 ## 인용 제목 줄 다음부터 절이 끝나는 곳까지의 위치. 절이 없으면 undefined를 돌려준다. */
function quoteSectionRange(body: string): { start: number; end: number } | undefined {
	let start: number | undefined;
	for (const { text, offset, length } of bodyLines(body)) {
		if (start === undefined) {
			if (text.trimEnd() === QUOTE_HEADING) start = offset + length;
		} else if (SECTION_END_PATTERN.test(text)) {
			return { start, end: offset };
		}
	}
	return start === undefined ? undefined : { start, end: body.length };
}

/**
 * 인용 절이 없는 본문에 빈 인용 절을 만든다. ## 출처 절이 있으면 그 앞에, 없으면 본문 끝에 둔다.
 * 있던 본문은 고치지 않고 인용 절과 그 앞의 빈 줄만 더한다.
 */
function withQuoteSection(body: string): string {
	if (quoteSectionRange(body)) return body;
	for (const { text, offset } of bodyLines(body)) {
		if (text.trimEnd() === ATTRIBUTION_HEADING)
			return `${body.slice(0, offset)}${QUOTE_SECTION}\n${body.slice(offset)}`;
	}
	const gap = body === "" || body.endsWith("\n\n") ? "" : body.endsWith("\n") ? "\n" : "\n\n";
	return `${body}${gap}${QUOTE_SECTION}`;
}

/** 인용 절 안의 quote callout을 읽는다. 절 밖의 callout과 다른 종류의 callout은 인용문이 아니다. */
function quotesOf(body: string): Quote[] {
	const range = quoteSectionRange(body);
	if (!range) return [];
	const quotes: Quote[] = [];
	let current: { page?: number; lines: string[] } | undefined;
	const finish = () => {
		const text = current?.lines.join("\n").trim();
		if (current && text) quotes.push(current.page === undefined ? { text } : { page: current.page, text });
		current = undefined;
	};
	for (const line of body.slice(range.start, range.end).split(/\r?\n/)) {
		const header = QUOTE_CALLOUT_PATTERN.exec(line);
		if (header) {
			finish();
			const page = QUOTE_PAGE_PATTERN.exec(header[1].trim());
			current = page ? { page: Number(page[1]), lines: [] } : { lines: [] };
		} else if (current && line.startsWith(">")) {
			current.lines.push(line.replace(/^> ?/, ""));
		} else {
			finish();
		}
	}
	finish();
	return quotes;
}

/** 인용문 하나를 `> [!quote] p. 14` callout으로 적는다. 여러 줄이면 모든 줄을 callout 안에 넣는다. */
function quoteCallout(text: string, page: number): string {
	const lines = text.split("\n").map((line) => (line ? `> ${line}` : ">"));
	return [`> [!quote] p. ${page}`, ...lines].join("\n");
}

/** 최근 날짜가 앞에 오고 날짜가 없는 쪽은 뒤로 간다. */
function compareRecentFirst(a: string | undefined, b: string | undefined): number {
	if (a === b) return 0;
	if (a === undefined) return 1;
	if (b === undefined) return -1;
	return b.localeCompare(a);
}

function compareTitle(a: ShelfBook, b: ShelfBook): number {
	return a.title.localeCompare(b.title, "ko");
}

/**
 * 즐겨찾기한 책이 있으면 그 책을 제목 가나다순으로 모은 선반을 맨 앞에 더한다. 책은 원래 선반에도 그대로 둔다.
 * 태그 선반에서는 같은 책이 여러 선반에 놓이므로 경로가 같은 책은 한 번만 모은다.
 */
export function withFavoriteShelf(shelves: Shelf[]): ShownShelf[] {
	const favorites = new Map(
		shelves
			.flatMap((shelf) => shelf.books)
			.filter((book) => book.favorite)
			.map((book) => [book.path, book]),
	);
	if (favorites.size === 0) return shelves;
	return [{ basis: "favorite", books: [...favorites.values()].sort(compareTitle) }, ...shelves];
}

/**
 * 책마다 놓일 선반 이름을 받아 선반 이름별로 책을 모은다. 이름이 없는 책은 null 선반에 모은다.
 * 책 하나가 같은 이름을 두 번 내도 그 선반에는 한 번만 놓는다.
 */
function groupByShelfName(books: ShelfBook[], namesOf: (book: ShelfBook) => string[]): Map<string | null, ShelfBook[]> {
	const booksOfShelf = new Map<string | null, ShelfBook[]>();
	for (const book of books) {
		const names = [...new Set(namesOf(book))];
		for (const name of names.length > 0 ? names : [null])
			booksOfShelf.set(name, [...(booksOfShelf.get(name) ?? []), book]);
	}
	return booksOfShelf;
}

/** 앞에 놓을 이름 순서를 따르고, 그 밖의 이름은 가나다순으로 뒤에 놓는다. 이름 없는 선반은 맨 끝이다. */
function shelfNames(booksOfShelf: Map<string | null, ShelfBook[]>, leading: readonly string[]): (string | null)[] {
	const names = [...booksOfShelf.keys()].filter((name): name is string => name !== null);
	const rest = names.filter((name) => !leading.includes(name)).sort((a, b) => a.localeCompare(b, "ko"));
	return [...leading.filter((name) => booksOfShelf.has(name)), ...rest, ...(booksOfShelf.has(null) ? [null] : [])];
}

export class Armarium {
	constructor(private readonly deps: ArmariumDeps) {}

	async registerBook(input: ManualBookInput): Promise<RegisterResult> {
		return this.createBookNote(input, input, QUOTE_SECTION);
	}

	/**
	 * 출처를 차례로 검색해 처음으로 결과를 낸 출처의 결과만 돌려준다(ADR-0001).
	 * 오류는 결과 없음과 다르게 보고 다음 출처로 넘어가지 않는다. 키 오류나 호출 한도를 사용자가 알아야 한다.
	 */
	async searchBooks(query: string): Promise<BookCandidate[]> {
		const trimmed = query.trim();
		if (!trimmed) return [];
		for (const source of this.deps.sources.filter((s) => s.enabled())) {
			const results = await source.search(trimmed);
			if (results.length > 0) return results;
		}
		return [];
	}

	/** 검색 결과에서 고른 판본을 그 판본을 찾은 출처에서 상세 조회해 책 노트로 만든다. */
	async registerFromSource(
		candidate: Pick<BookCandidate, "source" | "sourceId">,
		reading: ReadingInput,
	): Promise<RegisterResult> {
		const source = this.deps.sources.find((s) => s.name === candidate.source);
		if (!source) throw new Error(`설정되지 않은 출처입니다: ${candidate.source}`);
		const book = await source.detail(candidate.sourceId);
		// YES24 응답을 쓴 책 노트에만 YES24 상품 번호와 출처 표기를 남긴다(ADR-0001).
		const fromYes24 = book.source === "yes24";
		return this.createBookNote(
			{
				...book,
				publishedDate: sourceDate(book.publishedDate),
				language: sourceLanguage(book.language),
				yes24Id: fromYes24 ? book.sourceId : undefined,
			},
			reading,
			fromYes24 ? `${QUOTE_SECTION}\n${yes24Attribution(book.link)}` : QUOTE_SECTION,
		);
	}

	private async createBookNote(book: BookFields, reading: ReadingInput, body: string): Promise<RegisterResult> {
		if (!toFileName(book.title)) return { ok: false, reason: "invalid-title" };

		const isbn = normalizeIsbn(book.isbn);
		if (isbn) {
			const existing = await this.findByIsbn(isbn);
			if (existing) return { ok: false, reason: "duplicate-isbn", existingPath: existing };
		}

		// 제목 말고는 비워 둘 수 있다. 빈 값은 속성을 만들지 않아 아직 모르는 정보로 남긴다.
		const authors = book.authors.map((a) => a.trim()).filter(Boolean);
		const translators = (book.translators ?? []).map((t) => t.trim()).filter(Boolean);
		const path = await this.availableNotePath(book.title, authors);
		const frontmatter: Frontmatter = { title: book.title.trim() };
		const text = (key: string, value: string | undefined) => {
			if (value?.trim()) frontmatter[key] = value.trim();
		};
		text("subtitle", book.subtitle);
		if (authors.length > 0) frontmatter.author = authors;
		if (translators.length > 0) frontmatter.translator = translators;
		text("publisher", book.publisher);
		text("published_date", book.publishedDate);
		if (isPageCount(book.pages)) frontmatter.pages = book.pages;
		if (isbn) frontmatter.isbn = isbn;
		text("language", book.language);
		text("original_title", book.originalTitle);
		text("description", book.description);
		text("toc", book.toc);
		const summary: BookSummary = {
			title: book.title.trim(),
			authors,
			category: textOf(book.category),
			description: textOf(book.description),
			toc: textOf(book.toc),
		};
		// Claude 호출이 실패해도 등록은 막지 않는다. 출처가 준 카테고리만 남기고 사유를 알린다.
		let categoryAndTagsError: string | undefined;
		let made: CategoryAndTags = { category: summary.category, tags: [] };
		try {
			made = await this.makeCategoryAndTags(summary);
		} catch (error) {
			categoryAndTagsError = errorMessage(error);
		}
		text("category", made.category);
		if (made.tags.length > 0) frontmatter.tags = made.tags;
		text("yes24_id", book.yes24Id);
		text("cover", book.coverUrl);
		text("spine", book.spineUrl);
		if (isSizeMm(book.thickness)) frontmatter.thickness = book.thickness;
		if (isSizeMm(book.height)) frontmatter.height = book.height;
		if (isHardcover(book.binding)) frontmatter.binding = book.binding;
		frontmatter.status = reading.status;
		// 빈 날짜는 기억나지 않는 날짜로 보고 속성을 만들지 않는다.
		if (hasReadingDates(reading.status)) {
			if (reading.startDate) frontmatter.start_date = reading.startDate;
			if (reading.endDate) frontmatter.end_date = reading.endDate;
		}
		frontmatter.created = this.deps.today();
		await this.deps.vault.createNote(path, frontmatter, body);
		return categoryAndTagsError === undefined ? { ok: true, path } : { ok: true, path, categoryAndTagsError };
	}

	/**
	 * 책 노트의 카테고리와 태그를 Claude로 다시 만든다. 카테고리는 비어 있을 때만 채워서 직접 고친 값을 지키고,
	 * 태그는 새 태그를 뒤에 더하기만 한다. Claude 호출이 실패하면 책 노트를 바꾸지 않고 오류를 던진다.
	 */
	async regenerateCategoryAndTags(path: string): Promise<RegenerateResult> {
		const note = isBookNotePath(path)
			? (await this.deps.vault.listNotes(BOOK_FOLDER)).find((n) => n.path === path)
			: undefined;
		if (!note) return { ok: false, reason: "not-book-note" };

		const summary = summaryOf(note);
		const { category, tags } = await this.makeCategoryAndTags(summary);
		// Claude를 기다리는 사이에 사용자가 노트를 고쳤을 수 있어 지금 속성을 다시 보고 합친다.
		let result: RegenerateResult = { ok: true, category, addedTags: [] };
		await this.deps.vault.updateFrontmatter(path, (frontmatter) => {
			const current = textOf(frontmatter.category);
			if (!current && category) frontmatter.category = category;
			const existing = textList(frontmatter.tags);
			const addedTags = tags.filter((tag) => !existing.includes(tag));
			if (addedTags.length > 0) frontmatter.tags = [...existing, ...addedTags];
			result = { ok: true, category: current ?? category, addedTags };
		});
		return result;
	}

	/**
	 * YES24 상품 번호가 있고 책 높이가 없는 책 노트에 YES24 상세 조회로 받은 책 높이를 채운다. 다른 속성은 바꾸지 않는다.
	 */
	async fillBookHeights(): Promise<FillBookHeightsResult> {
		const { filled, missing, ...failures } = await this.fillFromYes24({
			isFilled: (frontmatter) => isSizeMm(frontmatter.height),
			options: { spine: false, binding: false },
			valueOf: ({ height }) => (isSizeMm(height) ? { height } : undefined),
		});
		return { filled, noHeight: missing, ...failures };
	}

	/**
	 * YES24 상품 번호가 있고 제본이 비어 있는 책 노트 가운데 YES24가 양장본이라고 알려 준 책에 제본을 남긴다.
	 * 표기가 없는 책은 양장본이 아니라고 단정할 수 없어 비워 두므로 다음에 실행할 때 다시 조회한다.
	 */
	async fillHardcovers(): Promise<FillHardcoversResult> {
		const { filled, missing, ...failures } = await this.fillFromYes24({
			isFilled: (frontmatter) => textOf(frontmatter.binding) !== undefined,
			options: { spine: false },
			valueOf: ({ binding }) => (isHardcover(binding) ? { binding } : undefined),
		});
		return { filled, unmarked: missing, ...failures };
	}

	/**
	 * YES24 상품 번호가 있고 아직 채우지 않은 책 노트마다 상세 조회로 받은 속성을 더한다. missing은 YES24에 값이 없는 책의 수다.
	 * 호출 한도를 넘지 않도록 한 권씩 차례로 조회하고, 한 권이 실패해도 나머지 책은 계속 채운다.
	 */
	private async fillFromYes24({
		isFilled,
		options,
		valueOf,
	}: {
		isFilled: (frontmatter: Frontmatter) => boolean;
		options: DetailOptions;
		valueOf: (book: SourceBook) => Frontmatter | undefined;
	}): Promise<{ filled: number; missing: number; failed: number; firstError?: string }> {
		const source = this.deps.sources.find((s) => s.name === "yes24");
		if (!source) throw new Error("YES24 출처가 설정되지 않았습니다.");
		const result: { filled: number; missing: number; failed: number; firstError?: string } = {
			filled: 0,
			missing: 0,
			failed: 0,
		};
		for (const note of await this.deps.vault.listNotes(BOOK_FOLDER)) {
			const yes24Id = textOf(note.frontmatter.yes24_id);
			if (!yes24Id || isFilled(note.frontmatter)) continue;
			let value: Frontmatter | undefined;
			try {
				value = valueOf(await source.detail(yes24Id, options));
			} catch (error) {
				result.failed++;
				result.firstError ??= errorMessage(error);
				continue;
			}
			if (!value) {
				result.missing++;
				continue;
			}
			// 조회를 기다리는 사이에 사용자가 값을 적었으면 그 값을 지킨다.
			await this.deps.vault.updateFrontmatter(note.path, (frontmatter) => {
				if (isFilled(frontmatter)) return;
				Object.assign(frontmatter, value);
				result.filled++;
			});
		}
		return result;
	}

	async applyReadingAction(path: string, action: ReadingAction): Promise<ReadingActionResult> {
		if (!(await this.isBookNote(path))) return NOT_BOOK_NOTE;
		const status = READING_ACTION_STATUS[action];
		let result: ReadingActionResult = { ok: true, status };
		await this.deps.vault.updateFrontmatter(path, (frontmatter) => {
			// 명령 목록을 연 뒤에 속성을 고쳤을 수 있어 쓰는 순간의 독서 상태로 다시 판단한다.
			const current = frontmatter.status;
			if (!canApplyReadingAction(current, action)) {
				result = isReadingStatus(current)
					? { ok: false, reason: "not-allowed", status: current }
					: { ok: false, reason: "not-allowed" };
				return;
			}
			frontmatter.status = status;
			if (action === "start-rereading") {
				frontmatter.past_readings = [...textList(frontmatter.past_readings), pastReading(frontmatter)];
				delete frontmatter.end_date;
				delete frontmatter.current_page;
			}
			if (status === "reading") {
				frontmatter.start_date = this.deps.today();
			} else if (hasReadingDates(status)) {
				frontmatter.end_date = this.deps.today();
				delete frontmatter.current_page;
			}
		});
		return result;
	}

	/**
	 * 책을 즐겨찾기에 추가하거나, 이미 즐겨찾기한 책이면 뺀다. 독서 상태와 관계없이 쓴다.
	 * 화면이 늦게 갱신돼도 어긋나지 않도록 쓰는 순간의 속성을 뒤집는다.
	 */
	async toggleFavorite(path: string): Promise<FavoriteResult> {
		if (!(await this.isBookNote(path))) return NOT_BOOK_NOTE;
		let favorite = false;
		await this.deps.vault.updateFrontmatter(path, (frontmatter) => {
			favorite = !isFavorite(frontmatter);
			if (favorite) frontmatter.favorite = true;
			else delete frontmatter.favorite;
		});
		return { ok: true, favorite };
	}

	/** 읽는 중인 책의 현재 쪽수를 저장한다. 책의 쪽수를 알면 그보다 큰 값은 받지 않는다. */
	async saveCurrentPage(path: string, page: number): Promise<CurrentPageResult> {
		if (!(await this.isBookNote(path))) return NOT_BOOK_NOTE;
		let result: CurrentPageResult = { ok: true };
		await this.deps.vault.updateFrontmatter(path, (frontmatter) => {
			if (!canSaveCurrentPage(frontmatter.status)) {
				result = { ok: false, reason: "not-reading" };
			} else if (!isPageCount(page) || (isPageCount(frontmatter.pages) && page > frontmatter.pages)) {
				result = { ok: false, reason: "invalid-page" };
			} else {
				frontmatter.current_page = page;
			}
		});
		return result;
	}

	/** 다 읽음이나 중단인 책에 평점을 저장한다. undefined를 주면 평점을 지워 아직 평가하지 않은 책으로 돌린다. */
	async saveRating(path: string, rating: number | undefined): Promise<RatingResult> {
		if (!(await this.isBookNote(path))) return NOT_BOOK_NOTE;
		if (rating !== undefined && !isRating(rating)) return { ok: false, reason: "invalid-rating" };
		let result: RatingResult = { ok: true };
		await this.deps.vault.updateFrontmatter(path, (frontmatter) => {
			// 패널을 연 뒤에 독서 상태를 고쳤을 수 있어 쓰는 순간의 독서 상태로 다시 판단한다.
			if (!canRate(frontmatter.status)) {
				result = { ok: false, reason: "not-rateable" };
			} else if (rating === undefined) {
				delete frontmatter.rating;
			} else {
				frontmatter.rating = rating;
			}
		});
		return result;
	}

	/** 책마다 하나인 리뷰를 review 속성에 저장한다. 비어 있으면 속성을 지운다. */
	async saveReview(path: string, review: string): Promise<ReviewResult> {
		if (!(await this.isBookNote(path))) return NOT_BOOK_NOTE;
		const text = review.trim();
		await this.deps.vault.updateFrontmatter(path, (frontmatter) => {
			if (text) frontmatter.review = text;
			else delete frontmatter.review;
		});
		return { ok: true };
	}

	/**
	 * 인용문을 쪽수와 함께 ## 인용 절 끝에 callout으로 더한다. 쪽수가 없으면 추가하지 않는다.
	 * 인용 절이 없으면 ## 출처 절 앞이나 본문 끝에 새로 만든다.
	 * 절 밖의 본문은 사용자의 자유 메모이므로 한 글자도 바꾸지 않는다.
	 */
	async addQuote(path: string, text: string, page: number | undefined): Promise<QuoteResult> {
		if (!(await this.isBookNote(path))) return NOT_BOOK_NOTE;
		if (!isPageCount(page)) return { ok: false, reason: "invalid-page" };
		const quote = text.replace(/\r\n?/g, "\n").trim();
		if (!quote) return { ok: false, reason: "empty-quote" };
		await this.deps.vault.updateBody(path, (current) => {
			const body = withQuoteSection(current);
			// withQuoteSection이 절을 만들어 두므로 범위가 늘 있다.
			const range = quoteSectionRange(body) ?? { start: body.length, end: body.length };
			// 절 끝의 빈 줄만 정리해 callout 사이와 다음 절 앞에 빈 줄 하나를 둔다.
			const section = body.slice(0, range.end).trimEnd();
			const rest = body.slice(range.end);
			return `${section}\n\n${quoteCallout(quote, page)}\n${rest ? `\n${rest}` : ""}`;
		});
		return { ok: true };
	}

	/** 책 노트를 Obsidian의 "삭제한 파일" 설정에 따라 지운다. 표지와 책등 이미지는 볼트에 저장하지 않으므로 함께 지울 파일이 없다(ADR-0003). */
	async deleteBook(path: string): Promise<DeleteBookResult> {
		if (!(await this.isBookNote(path))) return NOT_BOOK_NOTE;
		await this.deps.vault.trashNote(path);
		return { ok: true };
	}

	/** 책 노트를 고치는 명령이 먼저 확인하는 조건. 책 노트 경로이고 그 노트가 볼트에 있어야 한다. */
	private async isBookNote(path: string): Promise<boolean> {
		return isBookNotePath(path) && (await this.deps.vault.exists(path));
	}

	/** 카테고리가 없으면 Claude가 목록에서 고르고, 그 카테고리까지 넘겨 태그를 만든다. */
	private async makeCategoryAndTags(book: BookSummary): Promise<CategoryAndTags> {
		let category = book.category;
		if (!category) {
			const categories = categoryList(this.deps.categories());
			const chosen = (await this.deps.claude.chooseCategory(book, categories)).trim();
			// Claude가 목록 밖의 이름을 지어내면 남기지 않고 미분류로 둔다.
			if (categories.includes(chosen)) category = chosen;
		}
		const tags = await this.deps.claude.makeTags({ ...book, category }, await this.deps.vault.listTags());
		return { category, tags: autoTags(tags) };
	}

	/**
	 * 책장의 선반 목록. 독서 상태 선반은 책이 없어도 다섯 개를 모두 돌려준다.
	 * 카테고리와 태그 선반은 책이 있는 선반만 돌려주고 선반 안의 책은 제목 가나다순이다.
	 */
	listShelves(): Promise<StatusShelf[]>;
	listShelves(basis: ShelfBasis): Promise<Shelf[]>;
	async listShelves(basis: ShelfBasis = "status"): Promise<Shelf[]> {
		const notes = await this.deps.vault.listNotes(BOOK_FOLDER);
		if (basis === "status") return this.statusShelves(notes);
		const books = notes
			.flatMap((note) => {
				const { status } = note.frontmatter;
				return isReadingStatus(status) ? [shelfBookOf(note, status)] : [];
			})
			.sort(compareTitle);
		if (basis === "category") {
			const booksOfShelf = groupByShelfName(books, (book) => (book.category ? [book.category] : []));
			// 설정의 카테고리 목록 순서를 따르고, 목록에 없는 카테고리는 그 뒤에 놓는다.
			return shelfNames(booksOfShelf, categoryList(this.deps.categories())).map((category) => ({
				basis: "category" as const,
				category,
				books: booksOfShelf.get(category) ?? [],
			}));
		}
		const booksOfShelf = groupByShelfName(books, (book) => book.tags ?? []);
		return shelfNames(booksOfShelf, []).map((tag) => ({
			basis: "tag" as const,
			tag,
			books: booksOfShelf.get(tag) ?? [],
		}));
	}

	private statusShelves(notes: NoteFile[]): StatusShelf[] {
		return SHELF_ORDER.map((status) => {
			const dateKey = SHELF_SORT_DATE[status];
			const books = notes
				.filter((note) => note.frontmatter.status === status)
				.map((note) => ({
					book: shelfBookOf(note, status),
					date: toDateString(note.frontmatter[dateKey]),
				}))
				// 날짜가 같으면 볼트 파일 순서에 따라 순서가 바뀌지 않도록 제목순으로 놓는다.
				.sort((a, b) => compareRecentFirst(a.date, b.date) || a.book.title.localeCompare(b.book.title, "ko"));
			return { basis: "status", status, books: books.map(({ book }) => book) };
		});
	}

	/** 제목, 제목 (저자), 제목 (저자) 2, 3 … 순서로 비어 있는 첫 경로를 고른다. */
	private async availableNotePath(title: string, authors: string[]): Promise<string> {
		const base = toFileName(title);
		const byline = authors.join(", ");
		const withAuthor = byline ? `${base} (${toFileName(byline)})` : base;
		for (const name of [base, withAuthor]) {
			const path = `${BOOK_FOLDER}/${name}.md`;
			if (!(await this.deps.vault.exists(path))) return path;
		}
		for (let n = 2; ; n++) {
			const path = `${BOOK_FOLDER}/${withAuthor} ${n}.md`;
			if (!(await this.deps.vault.exists(path))) return path;
		}
	}

	private async findByIsbn(isbn: string): Promise<string | undefined> {
		const notes = await this.deps.vault.listNotes(BOOK_FOLDER);
		// YAML이 ISBN을 숫자로 읽었을 수도 있어 문자열로 바꿔 비교한다.
		return notes.find((note) => normalizeIsbn(String(note.frontmatter.isbn ?? "")) === isbn)?.path;
	}
}
