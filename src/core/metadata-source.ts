/** 책 정보를 받는 출처. 검색은 이 순서로 하고 앞 출처에 결과가 없을 때만 다음 출처로 간다(ADR-0001). */
export type SourceName = "yes24" | "google-books" | "open-library";

/** 검색 결과 목록에 보여 줄 판본 하나. 판본을 고르면 source의 sourceId로 상세 정보를 다시 받는다. */
export interface BookCandidate {
	source: SourceName;
	sourceId: string;
	title: string;
	authors: string[];
	publisher: string;
	/** YYYY-MM-DD, 출처가 연도나 연월만 알면 YYYY나 YYYY-MM. 출처가 날짜를 주지 않으면 빈 문자열이다. */
	publishedDate: string;
	coverUrl?: string;
}

/** 책장이 따로 그리는 제본. 종이 표지는 보통 책과 같은 모양이라 값을 두지 않는다. */
export type Binding = "hardcover";

/** 상세 조회로 받은 책 정보. 출처가 주지 않은 값은 비워 둔다. */
export interface SourceBook {
	source: SourceName;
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
	/** 출처가 준 언어 코드. 핵심 모듈이 ISO 639-1 두 글자로 줄이고 줄일 수 없으면 남기지 않는다. */
	language?: string;
	/** 출처의 분류가 카테고리 목록과 같은 이름 체계일 때만 채운다. YES24는 국내도서만 해당한다(ADR-0002). */
	category?: string;
	coverUrl?: string;
	/** 실제 책등 이미지 주소. 출처가 책등 이미지가 없다고 알려 준 책은 비워 둔다. */
	spineUrl?: string;
	/** 책 두께(mm). 핵심 모듈이 0보다 큰 수만 책 노트에 남긴다. */
	thickness?: number;
	/** 책 높이(mm). 핵심 모듈이 0보다 큰 수만 책 노트에 남긴다. */
	height?: number;
	/** 출처가 양장본이라고 알려 준 책만 채운다. 비어 있으면 양장본이 아니거나 출처에 표기가 없는 책이다. */
	binding?: Binding;
	/** 출처의 상품이나 판본 상세 페이지. YES24는 출처 표기의 링크로 쓴다. */
	link: string;
}

/** 상세 조회에서 일부 정보를 건너뛰는 선택 사항. */
export interface DetailOptions {
	/** false면 책등 이미지를 확인하지 않고 spineUrl을 비운다. 책등 이미지를 확인하는 출처만 이 값을 본다. */
	spine?: boolean;
	/** false면 요청을 더 보내야 하는 제본 확인을 하지 않는다. 제본을 따로 확인하는 출처만 이 값을 본다. */
	binding?: boolean;
}

/** 핵심 모듈이 책 정보를 받는 통로. */
export interface MetadataSourcePort {
	readonly name: SourceName;
	/**
	 * false면 검색 순서에서 이 출처를 건너뛴다. 키가 선택 사항인 출처가 키 없이 쓰일 때 false다.
	 * 키가 꼭 있어야 하는 출처는 늘 true이고 키 문제를 검색 오류로 알린다(ADR-0001).
	 */
	enabled(): boolean;
	search(query: string): Promise<BookCandidate[]>;
	detail(sourceId: string, options?: DetailOptions): Promise<SourceBook>;
}
