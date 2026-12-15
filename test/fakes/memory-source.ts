import type { BookCandidate, MetadataSourcePort, SourceBook } from "../../src/core/metadata-source";

/** 메타데이터 출처 포트의 메모리 가짜 구현. 넣어 둔 책을 제목이나 ISBN으로 찾아 준다. */
export class MemorySource implements MetadataSourcePort {
	constructor(private readonly books: SourceBook[]) {}

	readonly queries: string[] = [];

	async search(query: string): Promise<BookCandidate[]> {
		this.queries.push(query);
		return this.books
			.filter((book) => book.title.includes(query) || book.isbn === query)
			.map(({ sourceId, title, authors, publisher, publishedDate, coverUrl }) => ({
				sourceId,
				title,
				authors,
				publisher,
				publishedDate,
				...(coverUrl ? { coverUrl } : {}),
			}));
	}

	async detail(sourceId: string): Promise<SourceBook> {
		const book = this.books.find((b) => b.sourceId === sourceId);
		if (!book) throw new Error(`없는 상품: ${sourceId}`);
		return book;
	}
}
