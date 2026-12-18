import { AUTO_TAG_COUNT, type AiPort, type BookSummary } from "../core/ai-port";
import type { HttpPost } from "../sources/http";
import type { AiService } from "./services";

const CATEGORY_SYSTEM =
	"You classify books into exactly one category from a fixed list. Pick the category whose subject best fits the book. Answer with the category name exactly as listed.";

const TAGS_SYSTEM = [
	"You tag books by subject for a personal library.",
	`Create ${AUTO_TAG_COUNT.min} to ${AUTO_TAG_COUNT.max} English tags in kebab-case (lowercase ASCII letters, digits and hyphens, no leading #).`,
	"Each tag names a subject, field, method or theme of the book. Do not tag the title, author, publisher or format.",
	"When an existing tag in the vault means the same subject, reuse it exactly instead of making a near-duplicate.",
].join(" ");

/** 설정에서 고른 AI 서비스와 그 서비스의 키, 모델. 키를 넣지 않았으면 apiKey가 비어 있다. */
export interface SelectedAi {
	service: AiService;
	apiKey: string;
	model: string;
}

/**
 * AI 포트의 구현. 다른 출처 어댑터처럼 requestUrl로 각 서비스의 API를 직접 부른다.
 * 설정을 바꾸면 바로 반영되도록 부를 때마다 고른 서비스를 다시 묻는다.
 */
export class BookAi implements AiPort {
	constructor(
		private readonly post: HttpPost,
		private readonly selected: () => SelectedAi,
	) {}

	enabled(): boolean {
		return this.selected().apiKey !== "";
	}

	async chooseCategory(book: BookSummary, categories: string[]): Promise<string> {
		return this.ask(
			CATEGORY_SYSTEM,
			`${describeBook(book)}\n\nCategories: ${categories.join(", ")}`,
			{ category: { type: "string", enum: categories } },
			({ category }) => (typeof category === "string" ? category : undefined),
		);
	}

	async makeTags(book: BookSummary, existingTags: string[]): Promise<string[]> {
		return this.ask(
			TAGS_SYSTEM,
			`${describeBook(book)}\n\nExisting tags in the vault: ${existingTags.length > 0 ? existingTags.join(", ") : "(none)"}`,
			{ tags: { type: "array", items: { type: "string" } } },
			({ tags }) => (Array.isArray(tags) && tags.every((tag) => typeof tag === "string") ? tags : undefined),
		);
	}

	/** 구조화 출력으로 JSON 객체 하나를 받아 pick으로 답을 꺼낸다. 키가 없거나 응답을 쓸 수 없으면 오류를 던진다. */
	private async ask<T>(
		system: string,
		prompt: string,
		properties: Record<string, unknown>,
		pick: (answer: Record<string, unknown>) => T | undefined,
	): Promise<T> {
		const { service, apiKey, model } = this.selected();
		if (!apiKey) throw new Error(`${service.label} API 키를 설정하지 않았습니다.`);
		const schema = { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
		const { url, headers, body } = service.request({ system, prompt, schema }, model, apiKey);
		const { status, json } = await this.post({
			url,
			headers: { "content-type": "application/json", ...headers },
			body: JSON.stringify(body),
		});
		if (status !== 200) {
			throw new Error(`${service.label} 호출 실패 (${status}): ${apiErrorMessage(json) ?? "응답 없음"}`);
		}
		const result = service.read(json);
		if ("unusable" in result) throw new Error(`${service.label} 응답을 쓸 수 없습니다: ${result.unusable}`);
		const object = parseObject(result.text);
		const answer = object && pick(object);
		if (answer === undefined) throw new Error(`${service.label} 응답의 형식이 요청과 다릅니다.`);
		return answer;
	}
}

/** 세 서비스 모두 오류를 error.message에 담는다. Gemini는 키 오류일 때 그 객체를 배열로 한 번 더 감싼다. */
function apiErrorMessage(json: unknown): string | undefined {
	const body = (Array.isArray(json) ? json[0] : json) as { error?: { message?: string } } | null | undefined;
	return body?.error?.message;
}

function parseObject(text: string | undefined): Record<string, unknown> | undefined {
	try {
		const value: unknown = JSON.parse(text ?? "");
		return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;
	} catch {
		return undefined;
	}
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
