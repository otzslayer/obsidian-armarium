import { Notice } from "obsidian";
import type { FillBookHeightsResult, FillHardcoversResult } from "../core/armarium";
import { errorMessage } from "../core/error-message";

/** 채우기 명령마다 다른 알림 문구. summary는 실패한 책을 뺀 결과를 줄마다 적고, 조회한 책이 없으면 빈 목록이다. */
interface FillTexts<Result> {
	progress: string;
	/** "책 높이를"처럼 "채우지 못했습니다" 앞에 놓을 말. */
	target: string;
	empty: string;
	summary: (result: Result) => string[];
}

/** 채우기를 실행하고 결과를 알림으로 보여 준다. 책마다 조회하느라 오래 걸리므로 끝날 때까지 진행 알림을 둔다. */
async function fillWithNotice<Result extends { failed: number; firstError?: string }>(
	fill: () => Promise<Result>,
	{ progress: progressText, target, empty, summary }: FillTexts<Result>,
): Promise<void> {
	const progress = new Notice(progressText, 0);
	let result: Result;
	try {
		result = await fill();
	} catch (error) {
		console.error(`Armarium: ${target} 채우지 못함`, error);
		new Notice(`${target} 채우지 못했습니다: ${errorMessage(error)}`);
		return;
	} finally {
		progress.hide();
	}
	const { failed, firstError } = result;
	const lines = summary(result);
	if (failed > 0) lines.push(`조회하지 못한 책: ${failed}권 (${firstError ?? "알 수 없는 오류"})`);
	new Notice(lines.length > 0 ? lines.join("\n") : empty, failed > 0 ? 10_000 : undefined);
}

/** 책 높이 채우기를 실행하고 채운 책, 높이가 없는 책, 실패한 책의 수를 알림으로 보여 준다. */
export function fillBookHeightsWithNotice(fill: () => Promise<FillBookHeightsResult>): Promise<void> {
	return fillWithNotice(fill, {
		progress: "YES24에서 책 높이를 받는 중입니다…",
		target: "책 높이를",
		empty: "높이를 채울 책이 없습니다. YES24 상품 번호가 있고 책 높이가 없는 책만 채웁니다.",
		summary: ({ filled, noHeight, failed }) => {
			if (filled + noHeight + failed === 0) return [];
			const lines = [`책 높이를 채운 책: ${filled}권`];
			if (noHeight > 0) lines.push(`YES24도 높이를 모르는 책: ${noHeight}권`);
			return lines;
		},
	});
}

/** 양장본 표시 채우기를 실행하고 표시한 책, 양장 표기가 없는 책, 실패한 책의 수를 알림으로 보여 준다. */
export function fillHardcoversWithNotice(fill: () => Promise<FillHardcoversResult>): Promise<void> {
	return fillWithNotice(fill, {
		progress: "YES24에서 양장본인지 확인하는 중입니다…",
		target: "양장본 표시를",
		empty: "확인할 책이 없습니다. YES24 상품 번호가 있고 binding 속성이 없는 책만 확인합니다.",
		summary: ({ filled, unmarked, failed }) => {
			if (filled + unmarked + failed === 0) return [];
			const lines = [`양장본으로 표시한 책: ${filled}권`];
			if (unmarked > 0) lines.push(`YES24에서 양장 표기를 찾지 못한 책: ${unmarked}권`);
			return lines;
		},
	});
}
