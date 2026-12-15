import { PAGE, type QuoteResult, RATING, type RatingResult, type ReviewResult } from "../core/armarium";
import { runWithNotice } from "./run-with-notice";

export function saveRatingWithNotice(save: () => Promise<RatingResult>): Promise<boolean> {
	return runWithNotice("평점을 저장하지 못했습니다", save, {
		"not-book-note": "책 노트에만 평점을 저장할 수 있습니다.",
		"not-rateable": "다 읽음이나 중단인 책에만 평점을 매길 수 있습니다.",
		"invalid-rating": `평점은 ${RATING.min.toFixed(1)}부터 ${RATING.max.toFixed(1)}까지 ${RATING.step.toFixed(1)} 단위입니다.`,
	});
}

export function saveReviewWithNotice(save: () => Promise<ReviewResult>): Promise<boolean> {
	return runWithNotice("리뷰를 저장하지 못했습니다", save, {
		"not-book-note": "책 노트에만 리뷰를 저장할 수 있습니다.",
	});
}

export function addQuoteWithNotice(add: () => Promise<QuoteResult>): Promise<boolean> {
	return runWithNotice("인용문을 추가하지 못했습니다", add, {
		"not-book-note": "책 노트에만 인용문을 추가할 수 있습니다.",
		"invalid-page": `인용문의 쪽수는 ${PAGE.min} 이상인 정수여야 합니다.`,
		"empty-quote": "인용문이 비어 있습니다.",
	});
}
