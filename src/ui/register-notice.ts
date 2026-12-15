import { Notice } from "obsidian";
import type { RegenerateResult, RegisterResult } from "../core/armarium";

/** 등록 명령을 실행하고 결과를 알림으로 보여 준다. 등록했으면 true를 돌려준다. */
export async function registerWithNotice(register: () => Promise<RegisterResult>): Promise<boolean> {
	let result: RegisterResult;
	try {
		result = await register();
	} catch (error) {
		console.error("Armarium: 책 등록 실패", error);
		new Notice(`책을 등록하지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
		return false;
	}
	if (result.ok) {
		if (result.classificationError === undefined) {
			new Notice(`책을 등록했습니다: ${result.path}`);
		} else {
			// 카테고리와 태그 없이 등록한 책은 "카테고리와 태그 다시 만들기"로 채울 수 있다고 알려 준다.
			new Notice(
				`책을 등록했지만 카테고리와 태그를 붙이지 못했습니다: ${result.classificationError}\n` +
					'나중에 "카테고리와 태그 다시 만들기" 명령으로 채울 수 있습니다.',
				10_000,
			);
		}
		return true;
	}
	switch (result.reason) {
		case "duplicate-isbn":
			new Notice(`이미 등록한 ISBN입니다: ${result.existingPath}`);
			break;
		case "invalid-title":
			new Notice("파일 이름으로 쓸 수 있는 글자가 제목에 없습니다.");
			break;
	}
	return false;
}

/** 카테고리와 태그 다시 만들기를 실행하고 결과를 알림으로 보여 준다. */
export async function regenerateWithNotice(regenerate: () => Promise<RegenerateResult>): Promise<void> {
	const progress = new Notice("카테고리와 태그를 만드는 중입니다…", 0);
	let result: RegenerateResult;
	try {
		result = await regenerate();
	} catch (error) {
		console.error("Armarium: 카테고리와 태그 다시 만들기 실패", error);
		new Notice(`카테고리와 태그를 만들지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
		return;
	} finally {
		progress.hide();
	}
	if (!result.ok) {
		new Notice("책 노트에서만 카테고리와 태그를 다시 만들 수 있습니다.");
		return;
	}
	const category = result.category ?? "미분류";
	const added = result.addedTags.length > 0 ? result.addedTags.join(", ") : "없음";
	new Notice(`카테고리: ${category}\n더한 태그: ${added}`);
}
