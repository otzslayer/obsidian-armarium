import type {
	BookCandidate,
	DetailOptions,
	MetadataSourcePort,
	SourceBook,
	SourceName,
} from "../../src/core/metadata-source";

/** 메타데이터 출처 포트의 메모리 가짜 구현. 넣어 둔 책을 제목이나 ISBN으로 찾아 준다. */
export class MemorySource implements MetadataSourcePort {
	constructor(
		readonly name: SourceName,
		private readonly books: SourceBook[],
	) {}

	readonly queries: string[] = [];
	/** 상세 조회를 요청받은 상품 번호. */
	readonly detailIds: string[] = [];
	/** 상세 조회마다 받은 선택 사항. */
	readonly detailOptions: (DetailOptions | undefined)[] = [];
	private failure: Error | undefined;
	private disabled = false;

	/** 선택 출처의 키를 비운 상태처럼 이 출처를 쓸 수 없게 한다. */
	disable(): void {
		this.disabled = true;
	}

	enabled(): boolean {
		return !this.disabled;
	}

	/** 이후 검색이 이 오류로 실패하게 한다. 호출 한도나 키 오류 같은 출처 오류를 흉내 낸다. */
	failWith(error: Error): void {
		this.failure = error;
	}

	async search(query: string): Promise<BookCandidate[]> {
		this.queries.push(query);
		if (this.failure) throw this.failure;
		return this.books
			.filter((book) => book.title.includes(query) || book.isbn === query)
			.map(({ source, sourceId, title, authors, publisher, publishedDate, coverUrl }) => ({
				source,
				sourceId,
				title,
				authors,
				publisher,
				publishedDate,
				...(coverUrl ? { coverUrl } : {}),
			}));
	}

	async detail(sourceId: string, options?: DetailOptions): Promise<SourceBook> {
		this.detailIds.push(sourceId);
		this.detailOptions.push(options);
		const book = this.books.find((b) => b.sourceId === sourceId);
		if (!book) throw new Error(`없는 상품: ${sourceId}`);
		return book;
	}
}
