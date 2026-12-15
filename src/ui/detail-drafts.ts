/** 인용문 입력란의 본문과 쪽수. 쪽수를 비워 두면 null이다. */
export interface QuoteDraft {
	text: string;
	page: number | null;
}

const EMPTY_QUOTE: QuoteDraft = { text: "", page: null };

/**
 * 상세 패널에서 저장하지 않은 리뷰와 인용문 초안. 책장 화면이 하나 만들어 책 경로별로 기억하므로, 패널을 다시
 * 그려도 초안이 남고 책장 화면을 닫으면 사라진다.
 */
export class DetailDrafts {
	private readonly reviews = new Map<string, string>();
	private readonly quotes = new Map<string, QuoteDraft>();

	/** 입력란에 채울 리뷰. 기억한 초안이 없으면 저장된 리뷰다. */
	review(path: string, saved: string | undefined): string {
		return this.reviews.get(path) ?? saved ?? "";
	}

	/**
	 * 입력란의 리뷰를 기억한다. 저장된 리뷰와 같으면(앞뒤 공백 무시) 초안이 아니므로 잊어, 나중에 노트에서 고친
	 * 리뷰가 입력란을 채우게 한다.
	 */
	keepReview(path: string, text: string, saved: string | undefined): void {
		if (text.trim() === (saved ?? "")) this.reviews.delete(path);
		else this.reviews.set(path, text);
	}

	/**
	 * 리뷰를 저장하고 저장했으면 초안을 비운다. 저장하지 못했거나 저장이 던지면 다시 시도하도록 초안을 남긴다.
	 * 경로를 부를 때 받아 두므로 저장하는 동안 다른 책을 꺼내도 이 책의 초안만 비운다.
	 */
	async saveReview(path: string, save: () => Promise<boolean>): Promise<boolean> {
		const saved = await save();
		if (saved) this.reviews.delete(path);
		return saved;
	}

	/** 저장하지 않은 리뷰가 남았는지. 패널을 다시 그릴 때 리뷰 입력란을 열지 정한다. */
	hasReview(path: string): boolean {
		return this.reviews.has(path);
	}

	/** 본문이나 쪽수를 적은 인용문 초안이 남았는지. 패널을 다시 그릴 때 인용문 입력란을 열지 정한다. */
	hasQuote(path: string): boolean {
		const draft = this.quotes.get(path);
		return draft !== undefined && (draft.text !== "" || draft.page !== null);
	}

	/** 입력란에 채울 인용문. 기억한 초안이 없으면 빈 입력란이다. */
	quote(path: string): QuoteDraft {
		return { ...(this.quotes.get(path) ?? EMPTY_QUOTE) };
	}

	/** 입력란의 인용문을 기억한다. */
	keepQuote(path: string, draft: QuoteDraft): void {
		this.quotes.set(path, { ...draft });
	}

	/** 인용문을 추가하고 추가했으면 초안을 비운다. 추가하지 못했거나 추가가 던지면 초안을 남긴다. */
	async addQuote(path: string, add: () => Promise<boolean>): Promise<boolean> {
		const added = await add();
		if (added) this.quotes.delete(path);
		return added;
	}
}
