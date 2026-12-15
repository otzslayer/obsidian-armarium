// 응답 형식과 시험 자료를 다시 받는 요청: docs/research/2026-12-15-google-books-open-library.md
import type { BookCandidate, MetadataSourcePort, SourceBook } from "../core/metadata-source";
import type { HttpGet } from "./yes24";

const BASE_URL = "https://openlibrary.org";
const COVER_URL = "https://covers.openlibrary.org/b/id";
/** Open Library는 자동 요청에 앱을 알 수 있는 User-Agent를 붙이라고 요청한다. */
const HEADERS = { "User-Agent": "Armarium (Obsidian plugin)" };
/** 작품마다 검색어에 가장 잘 맞는 판본 하나가 editions에 들어온다. 책은 판본이므로 이 판본을 후보로 쓴다. */
const SEARCH_FIELDS = [
	"key",
	"title",
	"author_name",
	"editions",
	"editions.key",
	"editions.title",
	"editions.subtitle",
	"editions.publisher",
	"editions.publish_date",
	"editions.cover_i",
].join(",");

interface SearchEdition {
	key: string;
	title?: string;
	publisher?: string[];
	publish_date?: string[];
	cover_i?: number;
}

interface SearchResponse {
	docs: { title?: string; author_name?: string[]; editions?: { docs: SearchEdition[] } }[];
}

/** jscmd=details로 받는 판본 기록. 숫자 필드도 문자열로 들어오는 판본이 있다. */
interface EditionDetails {
	key: string;
	title?: string;
	subtitle?: string;
	authors?: { name?: string }[];
	publishers?: string[];
	publish_date?: string;
	isbn_13?: string[];
	isbn_10?: string[];
	number_of_pages?: number | string;
	languages?: { key: string }[];
	translation_of?: string;
	description?: string | { value?: string };
	covers?: number[];
}

/** Open Library 언어 키 /languages/eng의 MARC 코드를 ISO 639-1로 바꾼다. 표에 없는 언어는 남기지 않는다. */
const ISO_639_1: Record<string, string> = {
	eng: "en",
	kor: "ko",
	jpn: "ja",
	chi: "zh",
	fre: "fr",
	ger: "de",
	spa: "es",
	ita: "it",
	por: "pt",
	rus: "ru",
	dut: "nl",
	swe: "sv",
	nor: "no",
	dan: "da",
	fin: "fi",
	pol: "pl",
	cze: "cs",
	gre: "el",
	tur: "tr",
	ara: "ar",
	heb: "he",
	lat: "la",
};

/** 판본 키 /books/OL7408140M에서 판본 번호만 꺼낸다. */
function editionId(key: string): string {
	return key.replace(/^\/books\//, "");
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * 출간일 문자열을 YYYY, YYYY-MM, YYYY-MM-DD 가운데 하나로 바꾼다. Open Library 판본은 연도만이나
 * "2004-11"처럼 연월까지만 아는 경우가 많다. 영어 날짜는 숫자로 바꾸고 그 밖의 형식은 연도만 꺼낸다.
 */
function toDate(value: string | undefined): string {
	const text = (value ?? "").trim();
	if (/^\d{4}(-\d{2}){0,2}$/.test(text)) return text;
	// 영어 날짜 "December 15, 2000"
	const english = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(text);
	const month = english ? MONTHS.indexOf(english[1].slice(0, 3).toLowerCase()) + 1 : 0;
	if (english && month > 0) return `${english[3]}-${String(month).padStart(2, "0")}-${english[2].padStart(2, "0")}`;
	return /\b(\d{4})\b/.exec(text)?.[1] ?? "";
}

function nonEmpty(value: string | undefined): string | undefined {
	const text = (value ?? "").trim();
	return text || undefined;
}

function candidateOf(edition: SearchEdition, authors: string[]): BookCandidate {
	const candidate: BookCandidate = {
		source: "open-library",
		sourceId: editionId(edition.key),
		title: nonEmpty(edition.title) ?? "",
		authors,
		publisher: nonEmpty(edition.publisher?.[0]) ?? "",
		publishedDate: toDate(edition.publish_date?.[0]),
	};
	if (edition.cover_i) candidate.coverUrl = `${COVER_URL}/${edition.cover_i}-M.jpg`;
	return candidate;
}

function sourceBookOf(details: EditionDetails): SourceBook {
	const id = editionId(details.key);
	const description = typeof details.description === "string" ? details.description : details.description?.value;
	const language = ISO_639_1[(details.languages?.[0]?.key ?? "").replace(/^\/languages\//, "")];
	const fields: Partial<SourceBook> = {
		subtitle: nonEmpty(details.subtitle),
		isbn: nonEmpty(details.isbn_13?.[0] ?? details.isbn_10?.[0]),
		pages: details.number_of_pages === undefined ? undefined : Number(details.number_of_pages),
		language,
		originalTitle: nonEmpty(details.translation_of),
		description: nonEmpty(description),
		coverUrl: details.covers?.[0] && details.covers[0] > 0 ? `${COVER_URL}/${details.covers[0]}-L.jpg` : undefined,
	};
	return {
		source: "open-library",
		sourceId: id,
		title: nonEmpty(details.title) ?? "",
		authors: (details.authors ?? []).map((a) => nonEmpty(a.name)).filter((name): name is string => !!name),
		translators: [],
		publisher: nonEmpty(details.publishers?.[0]) ?? "",
		publishedDate: toDate(details.publish_date),
		link: `${BASE_URL}/books/${id}`,
		// 값이 없는 선택 필드는 키를 만들지 않는다.
		...Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)),
	};
}

export class OpenLibrarySource implements MetadataSourcePort {
	readonly name = "open-library";

	/** 키가 필요 없는 출처라 늘 쓸 수 있다. */
	enabled(): boolean {
		return true;
	}

	constructor(private readonly http: HttpGet) {}

	async search(query: string): Promise<BookCandidate[]> {
		const body = (await this.get("/search.json", { q: query, limit: "20", fields: SEARCH_FIELDS })) as SearchResponse;
		return body.docs.flatMap((work) =>
			(work.editions?.docs ?? []).map((edition) => candidateOf(edition, work.author_name ?? [])),
		);
	}

	async detail(sourceId: string): Promise<SourceBook> {
		const bibkey = `OLID:${sourceId}`;
		const body = (await this.get("/api/books", { bibkeys: bibkey, jscmd: "details", format: "json" })) as Record<
			string,
			{ details?: EditionDetails } | undefined
		>;
		const details = body[bibkey]?.details;
		if (!details) throw new Error(`Open Library에서 판본을 찾지 못했습니다: ${sourceId}`);
		return sourceBookOf(details);
	}

	private async get(path: string, params: Record<string, string>): Promise<unknown> {
		const url = `${BASE_URL}${path}?${new URLSearchParams(params).toString()}`;
		const { status, json } = await this.http({ url, headers: HEADERS });
		if (status !== 200 || typeof json !== "object" || json === null) {
			throw new Error(`Open Library 요청 실패 (${status})`);
		}
		return json;
	}
}
