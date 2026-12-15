// 응답 형식과 시험 자료를 다시 받는 요청: docs/research/2026-12-15-google-books-open-library.md
import { normalizeIsbn } from "../core/armarium";
import type { BookCandidate, MetadataSourcePort, SourceBook } from "../core/metadata-source";
import type { HttpGet } from "./http";
import { toPlainText } from "./plain-text";

const BASE_URL = "https://www.googleapis.com/books/v1/volumes";

interface VolumeInfo {
	title?: string;
	subtitle?: string;
	authors?: string[];
	publisher?: string;
	publishedDate?: string;
	description?: string;
	industryIdentifiers?: { type: string; identifier: string }[];
	pageCount?: number;
	printedPageCount?: number;
	language?: string;
	imageLinks?: { thumbnail?: string; medium?: string };
}

interface Volume {
	id: string;
	volumeInfo: VolumeInfo;
}

/** 검색어가 10자리나 13자리 ISBN이면 정리한 ISBN을 돌려준다. */
function asIsbn(query: string): string | undefined {
	const digits = normalizeIsbn(query);
	return /^(\d{9}[\dX]|\d{13})$/.test(digits) ? digits : undefined;
}

/**
 * 표지 주소를 책 노트에 오래 남길 수 있는 형태로 바꾼다. 응답 주소의 imgtk는 요청마다 바뀌는 값이라 빼고,
 * edge=curl은 표지 모서리를 접힌 모양으로 그리는 장식이라 뺀다. Obsidian 화면은 https로만 불러온다.
 */
function coverOf(url: string | undefined): string | undefined {
	if (!url) return undefined;
	const cover = new URL(url);
	cover.protocol = "https:";
	cover.searchParams.delete("imgtk");
	cover.searchParams.delete("edge");
	return cover.toString();
}

function nonEmpty(value: string | undefined): string | undefined {
	const text = (value ?? "").trim();
	return text || undefined;
}

function candidateOf({ id, volumeInfo: info }: Volume): BookCandidate {
	const candidate: BookCandidate = {
		source: "google-books",
		sourceId: id,
		title: nonEmpty(info.title) ?? "",
		authors: info.authors ?? [],
		publisher: nonEmpty(info.publisher) ?? "",
		publishedDate: nonEmpty(info.publishedDate) ?? "",
	};
	const cover = coverOf(info.imageLinks?.thumbnail);
	if (cover) candidate.coverUrl = cover;
	return candidate;
}

function sourceBookOf({ id, volumeInfo: info }: Volume): SourceBook {
	const isbn = (type: string) => info.industryIdentifiers?.find((i) => i.type === type)?.identifier;
	// pageCount는 전자책 기준일 수 있어 인쇄본 쪽수를 먼저 쓴다.
	const pages = info.printedPageCount || info.pageCount || undefined;
	const fields: Partial<SourceBook> = {
		subtitle: nonEmpty(info.subtitle),
		isbn: isbn("ISBN_13") ?? isbn("ISBN_10"),
		pages,
		language: nonEmpty(info.language),
		description: toPlainText(info.description),
		coverUrl: coverOf(info.imageLinks?.medium ?? info.imageLinks?.thumbnail),
	};
	return {
		source: "google-books",
		sourceId: id,
		title: nonEmpty(info.title) ?? "",
		authors: info.authors ?? [],
		translators: [],
		publisher: nonEmpty(info.publisher) ?? "",
		publishedDate: nonEmpty(info.publishedDate) ?? "",
		link: `https://books.google.com/books?id=${encodeURIComponent(id)}`,
		// 값이 없는 선택 필드는 키를 만들지 않는다.
		...Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)),
	};
}

export class GoogleBooksSource implements MetadataSourcePort {
	readonly name = "google-books";

	constructor(
		private readonly http: HttpGet,
		/** 설정에서 키를 바꿔도 플러그인을 다시 불러오지 않도록 요청할 때마다 읽는다. */
		private readonly apiKey: () => string,
	) {}

	/** 키는 선택 사항이다. 키 없는 요청은 호출 한도에 걸리므로 키가 없으면 검색 순서에서 빠진다(ADR-0001). */
	enabled(): boolean {
		return this.apiKey() !== "";
	}

	async search(query: string): Promise<BookCandidate[]> {
		const isbn = asIsbn(query);
		const body = (await this.get("", { q: isbn ? `isbn:${isbn}` : query, printType: "books", maxResults: "20" })) as {
			items?: Volume[];
		};
		return (body.items ?? []).map(candidateOf);
	}

	async detail(sourceId: string): Promise<SourceBook> {
		return sourceBookOf((await this.get(`/${encodeURIComponent(sourceId)}`, {})) as Volume);
	}

	private async get(path: string, params: Record<string, string>): Promise<unknown> {
		const query = new URLSearchParams({ ...params, key: this.apiKey() }).toString();
		const { status, json } = await this.http({ url: `${BASE_URL}${path}?${query}`, headers: {} });
		if (status !== 200 || typeof json !== "object" || json === null) {
			throw new Error(`Google Books 요청 실패 (${status})`);
		}
		return json;
	}
}
