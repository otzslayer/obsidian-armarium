import { Notice } from "obsidian";
import type { DeleteBookResult } from "../core/armarium";
import { errorMessage } from "../core/error-message";

/** 책 삭제 명령을 실행하고 결과를 알림으로 보여 준다. */
export async function deleteBookWithNotice(remove: () => Promise<DeleteBookResult>): Promise<void> {
	let result: DeleteBookResult;
	try {
		result = await remove();
	} catch (error) {
		console.error("Armarium: 책 삭제 실패", error);
		new Notice(`책을 삭제하지 못했습니다: ${errorMessage(error)}`);
		return;
	}
	new Notice(result.ok ? '책 노트를 Obsidian의 "삭제한 파일" 설정에 따라 지웠습니다.' : "책 노트를 찾지 못했습니다.");
}
