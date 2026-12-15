import { Notice } from "obsidian";
import { errorMessage } from "../core/error-message";

type Outcome = { ok: true } | { ok: false; reason: string };
type Failure<R extends Outcome> = Exclude<R, { ok: true }>;
type Success<R extends Outcome> = Extract<R, { ok: true }>;

/** 실패 사유마다 보여 줄 문구. 결과에 담긴 값으로 문구를 만들어야 하면 함수를 준다. */
export type ReasonMessages<R extends Outcome> = {
	[K in Failure<R>["reason"]]: string | ((failure: Extract<Failure<R>, { reason: K }>) => string);
};

/**
 * 명령을 실행하고 실패 사유를 알림으로 보여 준다. 성공 문구를 주면 성공도 알린다. 성공했으면 true를 돌려준다.
 * failed는 "평점을 저장하지 못했습니다"처럼 명령이 던졌을 때 알림과 콘솔 기록에 쓰는 문장이다.
 */
export async function runWithNotice<R extends Outcome>(
	failed: string,
	run: () => Promise<R>,
	reasons: ReasonMessages<R>,
	success?: string | ((result: Success<R>) => string),
): Promise<boolean> {
	let result: R;
	try {
		result = await run();
	} catch (error) {
		console.error(`Armarium: ${failed}`, error);
		new Notice(`${failed}: ${errorMessage(error)}`);
		return false;
	}
	if (result.ok) {
		if (success !== undefined) new Notice(typeof success === "string" ? success : success(result as Success<R>));
		return true;
	}
	const failure = result as Failure<R> & { reason: keyof ReasonMessages<R> };
	const message = reasons[failure.reason] as string | ((failure: Failure<R>) => string);
	new Notice(typeof message === "string" ? message : message(failure));
	return false;
}
