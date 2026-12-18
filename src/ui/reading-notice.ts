import {
	type CurrentPageResult,
	canApplyReadingAction,
	type FavoriteResult,
	PAGE,
	type ReadingAction,
	type ReadingActionResult,
} from "../core/armarium";
import { runWithNotice } from "./run-with-notice";
import { STATUS_LABELS } from "./status-labels";

/** 독서 상태 명령을 실행하고 결과를 알림으로 보여 준다. 독서 상태를 바꿨으면 true를 돌려준다. */
export function readingActionWithNotice(
	action: ReadingAction,
	apply: () => Promise<ReadingActionResult>,
): Promise<boolean> {
	return runWithNotice(
		"독서 상태를 바꾸지 못했습니다",
		apply,
		{
			"not-book-note": "책 노트에서만 독서 상태를 바꿀 수 있습니다.",
			"not-allowed": ({ status }) => {
				if (!status) return "책 노트의 status 속성이 독서 상태 값이 아닙니다.";
				// 끝난 회차의 날짜를 덮어쓰지 않도록 읽기 시작 대신 다시 읽기를 쓰게 한다.
				if (action === "start-reading" && canApplyReadingAction(status, "start-rereading")) {
					return `${STATUS_LABELS[status]}인 책입니다. "다시 읽기 시작" 명령을 쓰세요.`;
				}
				return `${STATUS_LABELS[status]}인 책에는 이 명령을 쓸 수 없습니다.`;
			},
		},
		({ status }) => `독서 상태를 바꿨습니다: ${STATUS_LABELS[status]}`,
	);
}

/** 즐겨찾기를 추가하거나 해제하고 결과를 알림으로 보여 준다. 바꿨으면 true를 돌려준다. */
export function toggleFavoriteWithNotice(toggle: () => Promise<FavoriteResult>): Promise<boolean> {
	return runWithNotice(
		"즐겨찾기를 바꾸지 못했습니다",
		toggle,
		{ "not-book-note": "책 노트만 즐겨찾기에 추가할 수 있습니다." },
		({ favorite }) => (favorite ? "즐겨찾기에 추가했습니다." : "즐겨찾기에서 뺐습니다."),
	);
}

/** 현재 쪽수를 저장하고 결과를 알림으로 보여 준다. 저장했으면 true를 돌려준다. */
export function saveCurrentPageWithNotice(save: () => Promise<CurrentPageResult>): Promise<boolean> {
	return runWithNotice(
		"현재 쪽수를 저장하지 못했습니다",
		save,
		{
			"not-book-note": "책 노트에서만 현재 쪽수를 저장할 수 있습니다.",
			"not-reading": "읽는 중인 책에만 현재 쪽수를 저장할 수 있습니다.",
			"invalid-page": `현재 쪽수는 ${PAGE.min} 이상이고 책의 쪽수 이하인 정수여야 합니다.`,
		},
		"현재 쪽수를 저장했습니다.",
	);
}
