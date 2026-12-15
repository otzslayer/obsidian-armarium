import type { BookSummary, ClaudePort } from "../../src/core/claude-port";

/** Claude 포트의 메모리 가짜 구현. 정해 둔 카테고리와 태그를 돌려주고 받은 입력을 남긴다. */
export class MemoryClaude implements ClaudePort {
	readonly categoryRequests: { book: BookSummary; categories: string[] }[] = [];
	readonly tagRequests: { book: BookSummary; existingTags: string[] }[] = [];
	private failure: Error | undefined;

	constructor(private readonly answer: { category?: string; tags?: string[] } = {}) {}

	/** 이후 호출이 이 오류로 실패하게 한다. 키가 없거나 네트워크가 끊긴 상황을 흉내 낸다. */
	failWith(error: Error): void {
		this.failure = error;
	}

	async chooseCategory(book: BookSummary, categories: string[]): Promise<string> {
		this.categoryRequests.push({ book, categories });
		if (this.failure) throw this.failure;
		return this.answer.category ?? "";
	}

	async makeTags(book: BookSummary, existingTags: string[]): Promise<string[]> {
		this.tagRequests.push({ book, existingTags });
		if (this.failure) throw this.failure;
		return this.answer.tags ?? [];
	}
}
