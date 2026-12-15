// 출처 응답의 HTML 조각을 책 노트에 넣을 일반 글로 바꾼다. 여러 출처 어댑터가 함께 쓴다.

/** 소개글과 목차 같은 HTML 글에서 줄바꿈 태그는 줄바꿈으로, 나머지 태그는 지우고 문자 참조를 글자로 바꾼다. */
export function toPlainText(html: string | null | undefined): string | undefined {
	const text = decodeEntities(
		(html ?? "")
			.replace(/\r\n?/g, "\n")
			.replace(/<\/?br\s*\/?>/gi, "\n")
			.replace(/<[^>]*>/g, ""),
	).trim();
	return text || undefined;
}

const NAMED_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(text: string): string {
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
		if (code[0] !== "#") return NAMED_ENTITIES[code.toLowerCase()] ?? entity;
		const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
		// &#160;은 줄바꿈 없는 공백이라 일반 공백으로 바꾼다.
		return point === 160 ? " " : String.fromCodePoint(point);
	});
}
