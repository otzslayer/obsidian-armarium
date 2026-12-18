import { describe, expect, it } from "vitest";
import { type AiSettings, DEFAULT_AI_SETTINGS, selectedAi } from "../../src/ai/ai-settings";
import { isAiServiceId } from "../../src/ai/services";

const secret = (name: string) => (name ? `${name}의 값` : "");

function settings(changes: Partial<AiSettings> = {}): AiSettings {
	return { ...DEFAULT_AI_SETTINGS, ...changes };
}

describe("AI 서비스 설정", () => {
	it("0.9.1에서 저장한 설정은 그대로 Claude 키와 모델을 쓴다", () => {
		const saved = { claudeSecretName: "내 클로드 키", claudeModel: "claude-sonnet-5-5" };

		const { service, apiKey, model } = selectedAi(settings(saved), secret);

		expect([service.label, apiKey, model]).toEqual(["Claude", "내 클로드 키의 값", "claude-sonnet-5-5"]);
	});

	it("고른 서비스의 키와 모델만 쓴다", () => {
		const saved = settings({
			aiService: "gemini",
			claudeSecretName: "클로드",
			geminiSecretName: "제미나이",
			geminiModel: "gemini-3.8-flash",
		});

		const { service, apiKey, model } = selectedAi(saved, secret);

		expect([service.label, apiKey, model]).toEqual(["Gemini", "제미나이의 값", "gemini-3.8-flash"]);
	});

	it.each([
		["claude", "claude-haiku-5-5"],
		["openai", "gpt-6-luna"],
		["gemini", "gemini-3.5-flash-lite"],
	] as const)("%s 모델을 비워 두면 %s을 쓴다", (aiService, expected) => {
		const saved = settings({ aiService, claudeModel: "", openaiModel: "", geminiModel: "" });

		expect(selectedAi(saved, secret).model).toBe(expected);
	});

	it.each([
		["claude", true],
		["openai", true],
		["gemini", true],
		["toString", false],
		["", false],
		[undefined, false],
	])("저장된 서비스 이름 %s을 쓸 수 있는지 가린다", (value, expected) => {
		expect(isAiServiceId(value)).toBe(expected);
	});
});
