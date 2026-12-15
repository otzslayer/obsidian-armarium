import type { BookCandidate, MetadataSourcePort, SourceBook } from "../core/metadata-source";

/** 응답을 받는 HTTP 함수. Obsidian에서는 requestUrl로, 시험에서는 저장한 응답으로 채운다. */
export type HttpGet = (request: { url: string; headers: Record<string, string> }) => Promise<{
	status: number;
	json: unknown;
}>;

const BASE_URL = "https://apis.yes24.com/v1/goods";

interface Yes24Item {
	itemId: number;
	title: string | null;
	author: string | null;
	goodsSortNm: string | null;
	publisher: string | null;
	publishDate: string | null;
	cover: string | null;
}

/** detail=Y로 받는 상세 필드. */
interface Yes24DetailItem extends Yes24Item {
	subTitle: string | null;
	isbn13: string | null;
	pages: number | null;
	originalTitle: string | null;
	/** "원제"면 originalTitle이 원서 제목이고 "번역서"면 이 책을 옮긴 번역판의 제목이다. */
	originalTranslation: string | null;
	link: string | null;
	contentDetail: { bookIntroduction: string | null; tableOfContents: string | null } | null;
}

interface Yes24Response {
	success: boolean;
	message: string;
	errorCode: string | null;
	data: { items: Yes24Item[] } | null;
}

/** 분류 문자열의 첫 단계로 종이책만 고른다. eBook과 음반은 책장에 꽂을 판본이 아니다. */
function isPrintBook(item: Yes24Item): boolean {
	return /^(국내|외국)도서(-|$)/.test(item.goodsSortNm ?? "");
}

/** YES24 출간일 20151123을 2015-11-23으로 바꾼다. 형식이 다르면 빈 문자열을 돌려준다. */
function toDate(value: string | null): string {
	const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value ?? "");
	return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
}

function candidateOf(item: Yes24Item): BookCandidate {
	const candidate: BookCandidate = {
		source: "yes24",
		sourceId: String(item.itemId),
		title: nonEmpty(item.title) ?? "",
		authors: parseContributors(item.author).authors,
		publisher: nonEmpty(item.publisher) ?? "",
		publishedDate: toDate(item.publishDate),
	};
	if (item.cover) candidate.coverUrl = item.cover;
	return candidate;
}

const TRANSLATOR_ROLES = new Set(["역", "공역", "등역", "옮김", "번역"]);
const AUTHOR_ROLES = new Set([
	"저",
	"공저",
	"등저",
	"지음",
	"글",
	"글그림",
	"글,그림",
	"원저",
	"만화",
	"편",
	"편저",
	"공편저",
	"엮음",
]);
/** 그림, 감수처럼 저자로도 번역자로도 남기지 않는 역할. */
const OTHER_ROLES = new Set(["그림", "감수", "해설", "구성", "각색"]);
const KOREAN_ROLE = new RegExp(`^(.+?)\\s+(${[...TRANSLATOR_ROLES, ...AUTHOR_ROLES, ...OTHER_ROLES].join("|")})$`);
/** 외서의 역할 표시. TRN은 번역자, 나머지(ILT 그림, NRT 낭독 등)는 남기지 않는다. */
const ENGLISH_ROLE = /^(.+?)\s*\((TRN|ILT|NRT|INT|EDT)\)$/;

/**
 * YES24 author 문자열 "유발 하라리 저/조현욱 역/이태수 감수"를 저자와 번역자로 나눈다.
 * 한국어 역할이 붙은 부분만 이름을 쉼표로 나눈다. 외서의 "Hombergs, Tom"은 쉼표가 이름 안에 있다.
 */
function parseContributors(author: string | null): { authors: string[]; translators: string[] } {
	const authors: string[] = [];
	const translators: string[] = [];
	for (const raw of (author ?? "").split("/")) {
		const part = raw.trim();
		if (!part) continue;
		const english = ENGLISH_ROLE.exec(part);
		if (english) {
			if (english[2] === "TRN") translators.push(english[1].trim());
			continue;
		}
		const korean = KOREAN_ROLE.exec(part);
		if (!korean) {
			authors.push(part);
			continue;
		}
		const [, names, role] = korean;
		if (OTHER_ROLES.has(role)) continue;
		const people = names
			.replace(/\s+등$/, "")
			.split(",")
			.map((name) => name.trim())
			.filter(Boolean);
		(TRANSLATOR_ROLES.has(role) ? translators : authors).push(...people);
	}
	return { authors, translators };
}

/** 소개글과 목차의 HTML 줄바꿈을 줄바꿈으로, 나머지 태그는 지우고 문자 참조를 글자로 바꾼다. */
export function toPlainText(html: string | null | undefined): string | undefined {
	const text = decodeEntities(
		(html ?? "")
			.replace(/\r\n?/g, "\n")
			.replace(/<\/?br\s*\/?>/gi, "\n")
			.replace(/<[^>]*>/g, ""),
	).trim();
	return text || undefined;
}

const NAMED_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(text: string): string {
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
		if (code[0] !== "#") return NAMED_ENTITIES[code.toLowerCase()] ?? entity;
		const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
		// &#160;은 줄바꿈 없는 공백이라 일반 공백으로 바꾼다.
		return point === 160 ? " " : String.fromCodePoint(point);
	});
}

/**
 * 분류 문자열 "국내도서-인문"을 나눈다. 국내도서의 두 번째 단계만 카테고리 목록에 있는 이름이다(ADR-0002).
 * 외국도서 분류에는 언어 필드가 없어서 일본도서와 중국어 분류만 언어를 알 수 있고 나머지는 영어로 본다.
 */
function classify(goodsSortNm: string | null): { category?: string; language: string } {
	const [scope, second, third] = (goodsSortNm ?? "").split("-").map((level) => level.trim());
	if (scope === "국내도서") return second ? { category: second, language: "ko" } : { language: "ko" };
	if (second === "일본도서") return { language: "ja" };
	if (second === "제2외국어" && third === "중국어") return { language: "zh" };
	return { language: "en" };
}

function nonEmpty(value: string | null | undefined): string | undefined {
	const text = decodeEntities(value ?? "").trim();
	return text || undefined;
}

/**
 * 출처 표기에 붙일 상품 상세 링크. 링크는 책 노트 Markdown에 그대로 들어가므로
 * yes24.com의 https 주소이고 Markdown 링크를 끊는 글자가 없을 때만 응답 값을 쓰고, 아니면 상품 번호로 만든다.
 */
function productLink(item: Yes24DetailItem): string {
	const fallback = `https://www.yes24.com/product/goods/${Number(item.itemId)}`;
	const link = (item.link ?? "").trim();
	try {
		const url = new URL(link);
		const yes24 = url.hostname === "yes24.com" || url.hostname.endsWith(".yes24.com");
		return url.protocol === "https:" && yes24 && !/[\s()<>[\]]/.test(link) ? link : fallback;
	} catch {
		return fallback;
	}
}

function sourceBookOf(item: Yes24DetailItem): SourceBook {
	const { authors, translators } = parseContributors(item.author);
	const { category, language } = classify(item.goodsSortNm);
	const fields: Partial<SourceBook> = {
		subtitle: nonEmpty(item.subTitle),
		isbn: nonEmpty(item.isbn13),
		pages: item.pages ?? undefined,
		originalTitle: item.originalTranslation === "원제" ? nonEmpty(item.originalTitle) : undefined,
		description: toPlainText(item.contentDetail?.bookIntroduction),
		toc: toPlainText(item.contentDetail?.tableOfContents),
		category,
		coverUrl: nonEmpty(item.cover),
	};
	return {
		source: "yes24",
		sourceId: String(item.itemId),
		title: nonEmpty(item.title) ?? "",
		authors,
		translators,
		publisher: nonEmpty(item.publisher) ?? "",
		publishedDate: toDate(item.publishDate),
		language,
		link: productLink(item),
		// 값이 없는 선택 필드는 키를 만들지 않는다.
		...Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)),
	};
}

export class Yes24Source implements MetadataSourcePort {
	readonly name = "yes24";

	/** 키가 없어도 건너뛰지 않는다. 키 오류를 결과 없음으로 넘기지 않고 알린다(ADR-0001). */
	enabled(): boolean {
		return true;
	}

	constructor(
		private readonly http: HttpGet,
		/** 설정에서 키를 바꿔도 플러그인을 다시 불러오지 않도록 요청할 때마다 읽는다. */
		private readonly apiKey: () => string,
	) {}

	async search(query: string): Promise<BookCandidate[]> {
		const response = await this.get("itemList", { query, pageSize: "30" });
		if (response === undefined) return [];
		return response.items.filter(isPrintBook).map(candidateOf);
	}

	async detail(sourceId: string): Promise<SourceBook> {
		const response = await this.get("itemDetail", { searchType: "ItemId", query: sourceId, detail: "Y" });
		const item = response?.items[0] as Yes24DetailItem | undefined;
		if (!item) throw new Error(`YES24에서 상품을 찾지 못했습니다: ${sourceId}`);
		return sourceBookOf(item);
	}

	/** 결과가 없다는 404는 undefined로 돌려주고 나머지 실패는 오류로 알린다. */
	private async get(path: string, params: Record<string, string>): Promise<{ items: Yes24Item[] } | undefined> {
		const url = `${BASE_URL}/${path}?${new URLSearchParams(params).toString()}`;
		const { status, json } = await this.http({ url, headers: { "X-Api-Key": this.apiKey() } });
		const body = json as Yes24Response | null;
		if (status === 404) return undefined;
		if (status === 401) throw new Error("YES24 키가 올바르지 않습니다. 설정에서 키를 확인하세요.");
		if (status === 429) throw new Error("YES24 호출 한도를 넘었습니다. 잠시 뒤에 다시 시도하세요.");
		if (status !== 200 || !body?.success || !body.data) {
			throw new Error(`YES24 요청 실패 (${status}${body?.errorCode ? ` ${body.errorCode}` : ""})`);
		}
		return body.data;
	}
}
