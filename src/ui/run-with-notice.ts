import { Notice } from "obsidian";
import { errorMessage } from "../core/error-message";

/**
 * 명령을 실행하고 실패 사유를 알림으로 보여 준다. 성공 문구를 주면 성공도 알린다. 성공했으면 true를 돌려준다.
 * actionPhrase는 "평점을 저장"처럼 "하지 못했습니다" 앞에 붙는 동작이다.
 */
export async function runWithNotice<R extends { ok: true } | { ok: false; reason: string }>(
	actionPhrase: string,
	run: () => Promise<R>,
	reasons: Record<Exclude<R, { ok: true }>["reason"], string>,
	success?: string,
): Promise<boolean> {
	let result: R;
	try {
		result = await run();
	} catch (error) {
		console.error(`Armarium: ${actionPhrase} 실패`, error);
		new Notice(`${actionPhrase}하지 못했습니다: ${errorMessage(error)}`);
		return false;
	}
	if (result.ok) {
		if (success !== undefined) new Notice(success);
		return true;
	}
	new Notice(reasons[result.reason as Exclude<R, { ok: true }>["reason"]]);
	return false;
}
