import { AUTO_TAG_COUNT, type BookSummary, type ClaudePort } from "../core/claude-port";
import type { HttpPost } from "../sources/http";

const MESSAGES_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2026-10-21";
/** 최근 모델은 생각을 기본으로 켜고 그 토큰도 max_tokens에 들어가므로 짧은 답보다 넉넉히 둔다. */
const MAX_TOKENS = 4096;

const CATEGORY_SYSTEM =
	"You classify books into exactly one category from a fixed list. Pick the category whose subject best fits the book. Answer with the category name exactly as listed.";

const TAGS_SYSTEM = [
	"You tag books by subject for a personal library.",
	`Create ${AUTO_TAG_COUNT.min} to ${AUTO_TAG_COUNT.max} English tags in kebab-case (lowercase ASCII letters, digits and hyphens, no leading #).`,
	"Each tag names a subject, field, method or theme of the book. Do not tag the title, author, publisher or format.",
	"When an existing tag in the vault means the same subject, reuse it exactly instead of making a near-duplicate.",
].join(" ");

/** Claude 포트의 Claude API 구현. 다른 출처 어댑터처럼 requestUrl로 Messages API를 직접 부른다. */
export class AnthropicClaude implements ClaudePort {
	constructor(
		private readonly post: HttpPost,
		private readonly apiKey: () => string,
		private readonly model: () => string,
	) {}

	enabled(): boolean {
		return this.apiKey() !== "";
	}

	async chooseCategory(book: BookSummary, categories: string[]): Promise<string> {
		const answer = await this.ask(CATEGORY_SYSTEM, `${describeBook(book)}\n\nCategories: ${categories.join(", ")}`, {
			category: { type: "string", enum: categories },
		});
		if (typeof answer.category !== "string") throw new Error("Claude 응답의 형식이 카테고리와 다릅니다.");
		return answer.category;
	}

	async makeTags(book: BookSummary, existingTags: string[]): Promise<string[]> {
		const answer = await this.ask(
			TAGS_SYSTEM,
			`${describeBook(book)}\n\nExisting tags in the vault: ${existingTags.length > 0 ? existingTags.join(", ") : "(none)"}`,
			{ tags: { type: "array", items: { type: "string" } } },
		);
		const { tags } = answer;
		if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === "string")) {
			throw new Error("Claude 응답의 형식이 태그 목록과 다릅니다.");
		}
		return tags;
	}

	/** 구조화 출력으로 JSON 객체 하나를 받는다. 키가 없거나 응답을 쓸 수 없으면 오류를 던진다. */
	private async ask(
		system: string,
		prompt: string,
		properties: Record<string, unknown>,
	): Promise<Record<string, unknown>> {
		const apiKey = this.apiKey();
		if (!apiKey) throw new Error("Claude API 키를 설정하지 않았습니다.");
		const response = await this.post({
			url: MESSAGES_URL,
			headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": API_VERSION },
			body: JSON.stringify({
				model: this.model(),
				max_tokens: MAX_TOKENS,
				system,
				messages: [{ role: "user", content: prompt }],
				output_config: {
					format: {
						type: "json_schema",
						schema: { type: "object", properties, required: Object.keys(properties), additionalProperties: false },
					},
				},
			}),
		});
		const json = response.json as MessagesResponse | null;
		if (response.status !== 200) {
			throw new Error(`Claude 호출 실패 (${response.status}): ${json?.error?.message ?? "응답 없음"}`);
		}
		// 거절이나 잘린 응답의 JSON은 끝까지 쓰이지 않았을 수 있다.
		if (json?.stop_reason === "refusal" || json?.stop_reason === "max_tokens") {
			throw new Error(`Claude 응답을 쓸 수 없습니다: ${json.stop_reason}`);
		}
		// 생각 블록이 앞에 올 수 있어 순서가 아니라 종류로 답을 찾는다.
		const text = json?.content?.find((block) => block.type === "text")?.text;
		try {
			const answer: unknown = JSON.parse(text ?? "");
			if (typeof answer === "object" && answer !== null) return answer as Record<string, unknown>;
		} catch {
			// 아래에서 형식 오류로 알린다.
		}
		throw new Error("Claude 응답의 형식이 JSON 객체와 다릅니다.");
	}
}

interface MessagesResponse {
	stop_reason?: string;
	content?: { type: string; text?: string }[];
	error?: { message?: string };
}

/** 비어 있지 않은 책 정보만 이름표를 붙여 한 덩어리 글로 만든다. */
function describeBook(book: BookSummary): string {
	const lines = [`Title: ${book.title}`];
	if (book.authors.length > 0) lines.push(`Authors: ${book.authors.join(", ")}`);
	if (book.category) lines.push(`Category: ${book.category}`);
	if (book.description) lines.push(`Description:\n${book.description}`);
	if (book.toc) lines.push(`Table of contents:\n${book.toc}`);
	return lines.join("\n");
}
