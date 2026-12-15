import { Notice } from "obsidian";
import type { RegisterResult } from "../core/armarium";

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
		new Notice(`책을 등록했습니다: ${result.path}`);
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
