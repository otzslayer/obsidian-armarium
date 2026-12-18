import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BookAi } from "../../src/ai/book-ai";
import { AI_SERVICES, type AiServiceId } from "../../src/ai/services";
import type { BookSummary } from "../../src/core/ai-port";
import type { HttpPost } from "../../src/sources/http";

const BOOK: BookSummary = {
	title: "Get Your Hands Dirty on Clean Architecture",
	authors: ["Hombergs, Tom"],
	description: "Hexagonal architecture in practice",
	toc: "1. What's wrong with layers?",
};
const CATEGORIES = ["인문", "IT 모바일"];
const CATEGORY_SCHEMA = {
	type: "object",
	properties: { category: { type: "string", enum: CATEGORIES } },
	required: ["category"],
	additionalProperties: false,
};

interface Response {
	status: number;
	json: unknown;
}

interface ServiceCase {
	id: AiServiceId;
	model: string;
	url: string;
	headers: Record<string, string>;
	/** 카테고리를 물을 때 본문에 들어가야 하는 값. */
	body: Record<string, unknown>;
	/** 오류 경로 테스트용으로 손으로 만든 정상 종료 응답. */
	answer: (text: string) => unknown;
	/** 끝까지 쓰이지 않았거나 거절한 응답과 오류 메시지에 남아야 하는 사유. */
	unusable: [reason: string, json: unknown][];
	/** 실제 API에서 받은 오류 응답의 모양. */
	errors: [message: string, status: number, json: unknown][];
}

const DONE = '{"tags":["clean-code"]}';

const CASES: ServiceCase[] = [
	{
		id: "claude",
		model: "claude-haiku-5-5",
		url: "https://api.anthropic.com/v1/messages",
		headers: { "x-api-key": "test-key", "anthropic-version": "2026-10-21" },
		body: {
			model: "claude-haiku-5-5",
			output_config: { format: { type: "json_schema", schema: CATEGORY_SCHEMA } },
		},
		answer: (text) => ({
			stop_reason: "end_turn",
			content: [
				{ type: "thinking", thinking: "", signature: "sig" },
				{ type: "text", text },
			],
		}),
		unusable: [
			["refusal", { stop_reason: "refusal", content: [{ type: "text", text: DONE }] }],
			["max_tokens", { stop_reason: "max_tokens", content: [{ type: "text", text: DONE }] }],
		],
		errors: [
			[
				"invalid x-api-key",
				401,
				{ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } },
			],
		],
	},
	{
		id: "openai",
		model: "gpt-6-luna",
		url: "https://api.openai.com/v1/responses",
		headers: { authorization: "Bearer test-key" },
		body: {
			model: "gpt-6-luna",
			store: false,
			text: { format: { type: "json_schema", name: "answer", strict: true, schema: CATEGORY_SCHEMA } },
		},
		answer: (text) => ({
			status: "completed",
			output: [
				{ type: "reasoning", content: [] },
				{ type: "message", content: [{ type: "output_text", text }] },
			],
		}),
		unusable: [
			[
				"max_output_tokens",
				{ status: "incomplete", incomplete_details: { reason: "max_output_tokens" }, output: [{ type: "reasoning" }] },
			],
			[
				"refusal",
				{
					status: "completed",
					output: [{ type: "message", content: [{ type: "refusal", refusal: "I can't help with that." }] }],
				},
			],
		],
		errors: [
			[
				"The model `no-such-model` does not exist",
				404,
				{ error: { message: "The model `no-such-model` does not exist", code: "model_not_found" } },
			],
		],
	},
	{
		id: "gemini",
		model: "gemini-3.5-flash-lite",
		url: "https://generativelanguage.googleapis.com/v1beta/interactions",
		headers: { "x-goog-api-key": "test-key" },
		body: {
			model: "gemini-3.5-flash-lite",
			store: false,
			response_format: { type: "text", mime_type: "application/json", schema: CATEGORY_SCHEMA },
		},
		answer: (text) => ({
			status: "completed",
			steps: [
				{ type: "thought", signature: "sig" },
				{ type: "model_output", content: [{ type: "text", text }] },
			],
		}),
		// 실제로 토큰이 모자라면 steps 없이 status만 온다.
		unusable: [["incomplete", { status: "incomplete", object: "interaction" }]],
		// 키 오류는 배열에, 모델 이름 오류는 객체에 담겨 온다.
		errors: [
			[
				"API key not valid",
				400,
				[{ error: { code: 400, message: "API key not valid. Please pass a valid API key." } }],
			],
			["Model 'no-such-model' not found", 404, { error: { message: "Model 'no-such-model' not found." } }],
		],
	},
];

// 정상 응답은 각 서비스가 만든 요청으로 실제 API에서 받아 저장한 본문이다.
function fixture(id: AiServiceId, name: string): Response {
	return { status: 200, json: JSON.parse(readFileSync(join(__dirname, "../fixtures/ai", id, `${name}.json`), "utf8")) };
}

function aiWith(id: AiServiceId, response: Response, apiKey = "test-key") {
	const sent: { url: string; headers: Record<string, string>; body: Record<string, unknown>; text: string }[] = [];
	const post: HttpPost = async ({ url, headers, body }) => {
		sent.push({ url, headers, body: JSON.parse(body), text: body });
		return response;
	};
	const ai = new BookAi(post, () => ({ service: AI_SERVICES[id], apiKey, model: AI_SERVICES[id].defaultModel }));
	return { ai, sent };
}

describe.each(CASES)("$id 서비스", ({ id, url, headers, body, answer, unusable, errors }) => {
	const { label } = AI_SERVICES[id];

	it("카테고리 목록을 응답 스키마의 선택지로 넘기고 고른 카테고리를 돌려준다", async () => {
		const { ai, sent } = aiWith(id, fixture(id, "category"));

		expect(await ai.chooseCategory(BOOK, CATEGORIES)).toBe("IT 모바일");

		const [request] = sent;
		expect(request.url).toBe(url);
		expect(request.headers).toMatchObject({ "content-type": "application/json", ...headers });
		expect(request.body).toMatchObject(body);
		expect(request.text).toContain("Hexagonal architecture in practice");
		expect(request.text).toContain("1. What's wrong with layers?");
	});

	it("볼트의 기존 태그를 함께 넘기고 만든 태그를 돌려준다", async () => {
		const { ai, sent } = aiWith(id, fixture(id, "tags"));

		const tags = await ai.makeTags({ ...BOOK, category: "IT 모바일" }, ["software-architecture", "productivity"]);

		expect(tags.length).toBeGreaterThanOrEqual(5);
		expect(tags).toContain("software-architecture");
		expect(sent[0].text).toContain("IT 모바일");
		expect(sent[0].text).toContain("software-architecture, productivity");
	});

	it("키가 없으면 요청을 보내지 않고 오류를 던진다", async () => {
		const { ai, sent } = aiWith(id, { status: 200, json: answer(DONE) }, "");

		expect(ai.enabled()).toBe(false);
		await expect(ai.makeTags(BOOK, [])).rejects.toThrow(`${label} API 키`);
		expect(sent).toEqual([]);
	});

	it.each(errors)("오류 응답은 서비스 이름과 API가 준 메시지로 알린다: %s", async (message, status, json) => {
		const { ai } = aiWith(id, { status, json });

		await expect(ai.makeTags(BOOK, [])).rejects.toThrow(`${label} 호출 실패 (${status}): ${message}`);
	});

	it("본문이 JSON이 아닌 오류 응답도 상태 코드로 알린다", async () => {
		const { ai } = aiWith(id, { status: 502, json: null });

		await expect(ai.makeTags(BOOK, [])).rejects.toThrow(`${label} 호출 실패 (502)`);
	});

	it.each(unusable)("응답이 %s로 끝나면 결과를 쓰지 않고 오류를 던진다", async (reason, json) => {
		const { ai } = aiWith(id, { status: 200, json });

		await expect(ai.makeTags(BOOK, [])).rejects.toThrow(reason);
	});

	it.each(['{"tags":"clean-code"}', "not json", "null"])("스키마와 다른 응답은 오류로 본다: %s", async (text) => {
		const { ai } = aiWith(id, { status: 200, json: answer(text) });

		await expect(ai.makeTags(BOOK, [])).rejects.toThrow("형식");
	});
});

it("설정에서 서비스를 바꾸면 다음 호출부터 새 서비스로 보낸다", async () => {
	let id: AiServiceId = "claude";
	const urls: string[] = [];
	const post: HttpPost = async ({ url }) => {
		urls.push(url);
		return fixture(id, "category");
	};
	const ai = new BookAi(post, () => ({
		service: AI_SERVICES[id],
		apiKey: id === "claude" ? "" : "test-key",
		model: AI_SERVICES[id].defaultModel,
	}));
	expect(ai.enabled()).toBe(false);

	id = "openai";
	expect(ai.enabled()).toBe(true);
	await ai.chooseCategory(BOOK, CATEGORIES);
	id = "gemini";
	await ai.chooseCategory(BOOK, CATEGORIES);

	expect(urls).toEqual([
		"https://api.openai.com/v1/responses",
		"https://generativelanguage.googleapis.com/v1beta/interactions",
	]);
});
