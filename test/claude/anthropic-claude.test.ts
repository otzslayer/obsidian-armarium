import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AnthropicClaude } from "../../src/claude/anthropic-claude";
import type { BookSummary } from "../../src/core/claude-port";
import type { HttpPost } from "../../src/sources/http";

const BOOK: BookSummary = {
	title: "Get Your Hands Dirty on Clean Architecture",
	authors: ["Hombergs, Tom"],
	description: "Hexagonal architecture in practice",
	toc: "1. What's wrong with layers?",
};

interface SentRequest {
	url: string;
	headers: Record<string, string>;
	body: {
		model: string;
		max_tokens: number;
		system: string;
		messages: { role: string; content: string }[];
		output_config: { format: { type: string; schema: { properties: Record<string, unknown> } } };
	};
}

// 정상 응답은 어댑터가 보낸 요청으로 실제 Messages API에서 받아 저장한 본문이다.
const FIXTURES = join(__dirname, "../fixtures/claude");

function fixture(name: string): { status: number; json: unknown } {
	return { status: 200, json: JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), "utf8")) };
}

/** 오류 경로 테스트용으로 손으로 만든 응답. */
function message(json: unknown, stopReason = "end_turn") {
	return {
		status: 200,
		json: {
			stop_reason: stopReason,
			content: [
				{ type: "thinking", thinking: "", signature: "sig" },
				{ type: "text", text: JSON.stringify(json) },
			],
		},
	};
}

function claudeWith(response: { status: number; json: unknown }, apiKey = "sk-test") {
	const sent: SentRequest[] = [];
	const post: HttpPost = async ({ url, headers, body }) => {
		sent.push({ url, headers, body: JSON.parse(body) });
		return response;
	};
	const claude = new AnthropicClaude(
		post,
		() => apiKey,
		() => "claude-haiku-5-5",
	);
	return { claude, sent };
}

describe("Claude API 어댑터", () => {
	it("카테고리 목록을 응답 스키마의 선택지로 넘기고 고른 카테고리를 돌려준다", async () => {
		const { claude, sent } = claudeWith(fixture("category"));

		const category = await claude.chooseCategory(BOOK, ["인문", "IT 모바일"]);

		expect(category).toBe("IT 모바일");
		const [request] = sent;
		expect(request.url).toBe("https://api.anthropic.com/v1/messages");
		expect(request.headers).toMatchObject({ "x-api-key": "sk-test", "anthropic-version": "2026-10-21" });
		expect(request.body.model).toBe("claude-haiku-5-5");
		expect(request.body.output_config.format.schema.properties.category).toEqual({
			type: "string",
			enum: ["인문", "IT 모바일"],
		});
		expect(request.body.messages[0].content).toContain("Hexagonal architecture in practice");
		expect(request.body.messages[0].content).toContain("1. What's wrong with layers?");
	});

	it("볼트의 기존 태그를 함께 넘기고 만든 태그를 돌려준다", async () => {
		const { claude, sent } = claudeWith(fixture("tags"));

		const tags = await claude.makeTags({ ...BOOK, category: "IT 모바일" }, ["software-architecture", "productivity"]);

		expect(tags).toEqual([
			"software-architecture",
			"clean-architecture",
			"hexagonal-architecture",
			"domain-driven-design",
			"layered-architecture",
			"software-design",
		]);
		const content = sent[0].body.messages[0].content;
		expect(content).toContain("IT 모바일");
		expect(content).toContain("software-architecture, productivity");
	});

	it("키가 없으면 요청을 보내지 않고 오류를 던진다", async () => {
		const { claude, sent } = claudeWith(message({ tags: [] }), "");

		expect(claude.enabled()).toBe(false);
		await expect(claude.makeTags(BOOK, [])).rejects.toThrow("Claude API 키");
		expect(sent).toEqual([]);
	});

	it("오류 응답은 API가 준 오류 메시지로 알린다", async () => {
		const { claude } = claudeWith({
			status: 401,
			json: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } },
		});

		await expect(claude.makeTags(BOOK, [])).rejects.toThrow("invalid x-api-key");
	});

	it.each(["refusal", "max_tokens"])("응답이 %s로 끝나면 결과를 쓰지 않고 오류를 던진다", async (stopReason) => {
		const { claude } = claudeWith(message({ tags: ["clean-code"] }, stopReason));

		await expect(claude.makeTags(BOOK, [])).rejects.toThrow(stopReason);
	});

	it("스키마와 다른 응답은 오류로 본다", async () => {
		const { claude } = claudeWith(message({ tags: "clean-code" }));

		await expect(claude.makeTags(BOOK, [])).rejects.toThrow("형식");
	});
});
