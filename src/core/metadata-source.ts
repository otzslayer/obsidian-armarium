/** 검색 결과 목록에 보여 줄 판본 하나. 판본을 고르면 sourceId로 상세 정보를 다시 받는다. */
export interface BookCandidate {
	sourceId: string;
	title: string;
	authors: string[];
	publisher: string;
	/** YYYY-MM-DD. 출처가 날짜를 주지 않으면 빈 문자열이다. */
	publishedDate: string;
	coverUrl?: string;
}

/** 상세 조회로 받은 책 정보. 출처가 주지 않은 값은 비워 둔다. */
export interface SourceBook {
	source: "yes24";
	sourceId: string;
	title: string;
	subtitle?: string;
	authors: string[];
	translators: string[];
	publisher: string;
	publishedDate: string;
	isbn?: string;
	pages?: number;
	originalTitle?: string;
	description?: string;
	toc?: string;
	/** ISO 639-1 언어 코드. */
	language?: string;
	/** 출처의 분류가 카테고리 목록과 같은 이름 체계일 때만 채운다. YES24는 국내도서만 해당한다(ADR-0002). */
	category?: string;
	coverUrl?: string;
	/** 출처의 상품 상세 페이지. 출처 표기의 링크로 쓴다. */
	link: string;
}

/** 핵심 모듈이 책 정보를 받는 통로. */
export interface MetadataSourcePort {
	search(query: string): Promise<BookCandidate[]>;
	detail(sourceId: string): Promise<SourceBook>;
}
