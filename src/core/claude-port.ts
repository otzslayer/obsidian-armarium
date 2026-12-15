/**
 * Claude에 넘기는 책 정보. 리뷰와 인용문은 넘기지 않도록 이 타입에 자리를 두지 않는다.
 * 비어 있는 값은 속성을 두지 않는다.
 */
export interface BookSummary {
	title: string;
	authors: string[];
	category?: string;
	description?: string;
	toc?: string;
}

/** 핵심 모듈이 Claude에게 카테고리와 태그를 묻는 통로(ADR-0002). 호출이 실패하면 오류를 던진다. */
export interface ClaudePort {
	/** 카테고리 목록 가운데 이 책에 맞는 카테고리 하나를 고른다. */
	chooseCategory(book: BookSummary, categories: string[]): Promise<string>;
	/** 이 책의 태그를 만든다. 볼트에 이미 있는 태그를 함께 넘겨 같은 주제에는 같은 태그를 쓰게 한다. */
	makeTags(book: BookSummary, existingTags: string[]): Promise<string[]>;
}
