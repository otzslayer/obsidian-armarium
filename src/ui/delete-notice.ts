import type { DeleteBookResult } from "../core/armarium";
import { runWithNotice } from "./run-with-notice";

/** 책 삭제 명령을 실행하고 결과를 알림으로 보여 준다. */
export async function deleteBookWithNotice(deleteBook: () => Promise<DeleteBookResult>): Promise<void> {
	await runWithNotice(
		"책을 삭제하지 못했습니다",
		deleteBook,
		{ "not-book-note": "책 노트를 찾지 못했습니다." },
		'책 노트를 Obsidian의 "삭제한 파일" 설정에 따라 지웠습니다.',
	);
}
