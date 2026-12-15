import { Notice } from "obsidian";
import {
	type CurrentPageResult,
	canApplyReadingAction,
	type ReadingAction,
	type ReadingActionResult,
} from "../core/armarium";
import { errorMessage } from "../core/error-message";
import { STATUS_LABELS } from "./status-labels";

/** 독서 상태 명령을 실행하고 결과를 알림으로 보여 준다. 독서 상태를 바꿨으면 true를 돌려준다. */
export async function readingActionWithNotice(
	action: ReadingAction,
	apply: () => Promise<ReadingActionResult>,
): Promise<boolean> {
	let result: ReadingActionResult;
	try {
		result = await apply();
	} catch (error) {
		console.error("Armarium: 독서 상태 바꾸기 실패", error);
		new Notice(`독서 상태를 바꾸지 못했습니다: ${errorMessage(error)}`);
		return false;
	}
	if (result.ok) {
		new Notice(`독서 상태를 바꿨습니다: ${STATUS_LABELS[result.status]}`);
		return true;
	}
	if (result.reason === "not-book-note") {
		new Notice("책 노트에서만 독서 상태를 바꿀 수 있습니다.");
	} else if (action === "start-reading" && result.status && canApplyReadingAction(result.status, "start-rereading")) {
		// 끝난 회차의 날짜를 덮어쓰지 않도록 읽기 시작 대신 다시 읽기를 쓰게 한다.
		new Notice(`${STATUS_LABELS[result.status]}인 책입니다. "다시 읽기 시작" 명령을 쓰세요.`);
	} else if (result.status) {
		new Notice(`${STATUS_LABELS[result.status]}인 책에는 이 명령을 쓸 수 없습니다.`);
	} else {
		new Notice("책 노트의 status 속성이 독서 상태 값이 아닙니다.");
	}
	return false;
}

/** 현재 쪽수를 저장하고 결과를 알림으로 보여 준다. 저장했으면 true를 돌려준다. */
export async function saveCurrentPageWithNotice(save: () => Promise<CurrentPageResult>): Promise<boolean> {
	let result: CurrentPageResult;
	try {
		result = await save();
	} catch (error) {
		console.error("Armarium: 현재 쪽수 저장 실패", error);
		new Notice(`현재 쪽수를 저장하지 못했습니다: ${errorMessage(error)}`);
		return false;
	}
	if (result.ok) {
		new Notice("현재 쪽수를 저장했습니다.");
		return true;
	}
	switch (result.reason) {
		case "not-book-note":
			new Notice("책 노트에서만 현재 쪽수를 저장할 수 있습니다.");
			break;
		case "not-reading":
			new Notice("읽는 중인 책에만 현재 쪽수를 저장할 수 있습니다.");
			break;
		case "invalid-page":
			new Notice("현재 쪽수는 1 이상이고 책의 쪽수 이하인 정수여야 합니다.");
			break;
	}
	return false;
}
