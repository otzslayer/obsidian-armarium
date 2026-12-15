import { Notice } from "obsidian";
import type { FillBookHeightsResult } from "../core/armarium";
import { errorMessage } from "../core/error-message";

/** 책 높이 채우기를 실행하고 채운 책, 높이가 없는 책, 실패한 책의 수를 알림으로 보여 준다. */
export async function fillBookHeightsWithNotice(fill: () => Promise<FillBookHeightsResult>): Promise<void> {
	const progress = new Notice("YES24에서 책 높이를 받는 중입니다…", 0);
	let result: FillBookHeightsResult;
	try {
		result = await fill();
	} catch (error) {
		console.error("Armarium: 책 높이 채우기 실패", error);
		new Notice(`책 높이를 채우지 못했습니다: ${errorMessage(error)}`);
		return;
	} finally {
		progress.hide();
	}
	const { filled, noHeight, failed, firstError } = result;
	if (filled + noHeight + failed === 0) {
		new Notice("높이를 채울 책이 없습니다. YES24 상품 번호가 있고 책 높이가 없는 책만 채웁니다.");
		return;
	}
	const lines = [`책 높이를 채운 책: ${filled}권`];
	if (noHeight > 0) lines.push(`YES24도 높이를 모르는 책: ${noHeight}권`);
	if (failed > 0) lines.push(`조회하지 못한 책: ${failed}권 (${firstError ?? "알 수 없는 오류"})`);
	new Notice(lines.join("\n"), failed > 0 ? 10_000 : undefined);
}
