/**
 * AI 서비스에 넘기는 책 정보. 리뷰와 인용문은 넘기지 않도록 이 타입에 자리를 두지 않는다.
 * 비어 있는 값은 속성을 두지 않는다.
 */
export interface BookSummary {
	title: string;
	authors: string[];
	category?: string;
	description?: string;
	toc?: string;
}

/** 카테고리와 태그를 만든 결과. category가 없으면 미분류로 남는다. */
export interface CategoryAndTags {
	category?: string;
	tags: string[];
}

/**
 * 자동 태그의 개수 범위. 핵심 모듈은 최대 개수만 강제하고, 어댑터는 이 범위를 AI 서비스에 요청 문장으로 전한다.
 * 태그 형식은 영어 kebab-case다.
 */
export const AUTO_TAG_COUNT = { min: 5, max: 10 } as const;

/** 핵심 모듈이 설정에서 고른 AI 서비스에 카테고리와 태그를 묻는 통로(ADR-0002). 호출이 실패하면 오류를 던진다. */
export interface AiPort {
	/** 고른 AI 서비스의 키를 넣었는지. 선택 기능이라 키가 없으면 등록할 때 부르지 않는다. */
	enabled(): boolean;
	/** 카테고리 목록 가운데 이 책에 맞는 카테고리 하나를 고른다. */
	chooseCategory(book: BookSummary, categories: string[]): Promise<string>;
	/** 이 책의 태그를 만든다. 볼트에 이미 있는 태그를 함께 넘겨 같은 주제에는 같은 태그를 쓰게 한다. */
	makeTags(book: BookSummary, existingTags: string[]): Promise<string[]>;
}
