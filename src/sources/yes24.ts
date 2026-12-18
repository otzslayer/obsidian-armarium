import type { Binding, BookCandidate, DetailOptions, MetadataSourcePort, SourceBook } from "../core/metadata-source";
import type { HttpGet, HttpGetBytes } from "./http";
import { decodeEntities, toPlainText } from "./plain-text";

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
	/** 공식 책등 이미지 주소. 책등 이미지가 없는 책에도 주소가 있고 대체 이미지를 돌려준다(ADR-0003). */
	sideCover: string | null;
	/** 책 높이(mm). */
	length: number | null;
	/** 책 두께(mm). */
	height: number | null;
	/** 국내도서의 제본. 양장본은 "양장"이고 표기가 없는 책과 외국도서는 null이다(ADR-0004). */
	itemFormat: string | null;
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

/** 상품 페이지의 제목 옆 표기. "[ Hardcover ]"나 "[ Paperback, 2nd Edition ]"처럼 적혀 있다. */
const PAGE_FEATURE = /class="gd_feature">([^<]*)</;

/** 제목이나 소개글에 나온 Hardcover를 제본으로 읽지 않도록 제목 옆 표기만 본다(ADR-0004). */
function isHardcoverPage(html: string): boolean {
	return /\bhard(cover|back)\b/i.test(PAGE_FEATURE.exec(html)?.[1] ?? "");
}

function nonEmpty(value: string | null | undefined): string | undefined {
	const text = decodeEntities(value ?? "").trim();
	return text || undefined;
}

function productPageUrl(item: Yes24Item): string {
	return `https://www.yes24.com/product/goods/${Number(item.itemId)}`;
}

/**
 * 출처 표기에 붙일 상품 상세 링크. 링크는 책 노트 Markdown에 그대로 들어가므로
 * yes24.com의 https 주소이고 Markdown 링크를 끊는 글자가 없을 때만 응답 값을 쓰고, 아니면 상품 번호로 만든다.
 */
function productLink(item: Yes24DetailItem): string {
	const fallback = productPageUrl(item);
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
	return {
		source: "yes24",
		sourceId: String(item.itemId),
		title: nonEmpty(item.title) ?? "",
		subtitle: nonEmpty(item.subTitle),
		authors,
		translators,
		publisher: nonEmpty(item.publisher) ?? "",
		publishedDate: toDate(item.publishDate),
		isbn: nonEmpty(item.isbn13),
		pages: item.pages ?? undefined,
		language,
		originalTitle: item.originalTranslation === "원제" ? nonEmpty(item.originalTitle) : undefined,
		description: toPlainText(item.contentDetail?.bookIntroduction),
		toc: toPlainText(item.contentDetail?.tableOfContents),
		category,
		coverUrl: nonEmpty(item.cover),
		// YES24의 height는 책 높이가 아니라 두께(mm)다.
		thickness: item.height ?? undefined,
		height: item.length ?? undefined,
		link: productLink(item),
	};
}

/** 책등 이미지가 없는 책에 sideCover 주소가 돌려주는 회색 대체 이미지의 바이트 수와 크기(ADR-0003). */
const PLACEHOLDER_SPINE = { byteLength: 2858, width: 280, height: 400 };

/** JPEG의 프레임 시작(SOF) 표지에서 가로세로 크기를 읽는다. JPEG가 아니거나 표지가 없으면 undefined를 돌려준다. */
function jpegSize(bytes: ArrayBuffer): { width: number; height: number } | undefined {
	const view = new DataView(bytes);
	if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return undefined;
	let offset = 2;
	while (offset + 9 <= view.byteLength) {
		if (view.getUint8(offset) !== 0xff) return undefined;
		const marker = view.getUint8(offset + 1);
		// C4(허프만 표), C8(예약), CC(산술 부호 표)는 같은 범위에 있지만 SOF가 아니다.
		if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
			return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
		}
		offset += 2 + view.getUint16(offset + 2);
	}
	return undefined;
}

/** 바이트 수만 보면 같은 크기의 실제 책등을 잘못 버릴 수 있어 가로세로 크기도 함께 본다. */
function isPlaceholderSpine(bytes: ArrayBuffer): boolean {
	if (bytes.byteLength !== PLACEHOLDER_SPINE.byteLength) return false;
	const size = jpegSize(bytes);
	return size?.width === PLACEHOLDER_SPINE.width && size.height === PLACEHOLDER_SPINE.height;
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
		private readonly httpBytes: HttpGetBytes,
	) {}

	async search(query: string): Promise<BookCandidate[]> {
		const response = await this.get("itemList", { query, pageSize: "30" });
		if (response === undefined) return [];
		return response.items.filter(isPrintBook).map(candidateOf);
	}

	async detail(sourceId: string, options?: DetailOptions): Promise<SourceBook> {
		const response = await this.get("itemDetail", { searchType: "ItemId", query: sourceId, detail: "Y" });
		const item = response?.items[0] as Yes24DetailItem | undefined;
		if (!item) throw new Error(`YES24에서 상품을 찾지 못했습니다: ${sourceId}`);
		// 책등 확인은 이미지를 한 번 더 받으므로 책등 주소가 필요 없는 호출에서는 건너뛴다.
		const spineUrl = options?.spine === false ? undefined : await this.realSpine(nonEmpty(item.sideCover));
		return { ...sourceBookOf(item), spineUrl, binding: await this.bindingOf(item, options?.binding !== false) };
	}

	/**
	 * 국내도서는 응답의 itemFormat으로, 이 값이 비어 있는 외국도서는 상품 페이지의 표기로 양장본인지 본다(ADR-0004).
	 * "반양장"은 종이 표지라서 "양장"과 정확히 같은 값만 양장본으로 본다. 페이지를 받지 못하면 제본을 비워 둔다.
	 */
	private async bindingOf(item: Yes24DetailItem, readPage: boolean): Promise<Binding | undefined> {
		if (item.itemFormat?.trim() === "양장") return "hardcover";
		if (!readPage || !item.goodsSortNm?.startsWith("외국도서")) return undefined;
		try {
			const { status, bytes } = await this.httpBytes(productPageUrl(item));
			return status === 200 && isHardcoverPage(new TextDecoder().decode(bytes)) ? "hardcover" : undefined;
		} catch (error) {
			console.warn("Armarium: YES24 상품 페이지에서 제본을 확인하지 못함", error);
			return undefined;
		}
	}

	/**
	 * sideCover 주소가 실제 책등 이미지를 돌려줄 때만 그 주소를 돌려준다.
	 * 요청이 실패하면 대체 이미지인지 알 수 없어 주소를 버리고 등록은 합성 책등으로 계속한다.
	 */
	private async realSpine(url: string | undefined): Promise<string | undefined> {
		if (!url) return undefined;
		try {
			const { status, bytes } = await this.httpBytes(url);
			return status === 200 && !isPlaceholderSpine(bytes) ? url : undefined;
		} catch (error) {
			console.warn("Armarium: YES24 책등 이미지를 확인하지 못함", error);
			return undefined;
		}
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
