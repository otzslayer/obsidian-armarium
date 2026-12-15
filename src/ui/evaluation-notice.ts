import { Notice } from "obsidian";
import { PAGE, type QuoteResult, RATING, type RatingResult, type ReviewResult } from "../core/armarium";
import { errorMessage } from "../core/error-message";

/** 명령을 실행하고 실패 사유를 알림으로 보여 준다. 성공했으면 true를 돌려준다. */
async function runWithNotice<R extends { ok: true } | { ok: false; reason: string }>(
	what: string,
	run: () => Promise<R>,
	reasons: Record<Exclude<R, { ok: true }>["reason"], string>,
): Promise<boolean> {
	let result: R;
	try {
		result = await run();
	} catch (error) {
		console.error(`Armarium: ${what} 실패`, error);
		new Notice(`${what}하지 못했습니다: ${errorMessage(error)}`);
		return false;
	}
	if (result.ok) return true;
	new Notice(reasons[result.reason as Exclude<R, { ok: true }>["reason"]]);
	return false;
}

export function saveRatingWithNotice(save: () => Promise<RatingResult>): Promise<boolean> {
	return runWithNotice("평점을 저장", save, {
		"not-book-note": "책 노트에만 평점을 저장할 수 있습니다.",
		"not-rateable": "다 읽음이나 중단인 책에만 평점을 매길 수 있습니다.",
		"invalid-rating": `평점은 ${RATING.min.toFixed(1)}부터 ${RATING.max.toFixed(1)}까지 ${RATING.step.toFixed(1)} 단위입니다.`,
	});
}

export function saveReviewWithNotice(save: () => Promise<ReviewResult>): Promise<boolean> {
	return runWithNotice("리뷰를 저장", save, {
		"not-book-note": "책 노트에만 리뷰를 저장할 수 있습니다.",
	});
}

export function addQuoteWithNotice(add: () => Promise<QuoteResult>): Promise<boolean> {
	return runWithNotice("인용문을 추가", add, {
		"not-book-note": "책 노트에만 인용문을 추가할 수 있습니다.",
		"invalid-page": `인용문의 쪽수는 ${PAGE.min} 이상인 정수여야 합니다.`,
		"empty-quote": "인용문이 비어 있습니다.",
	});
}
