import type { AiService } from "./services";

/** 최근 모델은 생각을 기본으로 켜고 그 토큰도 max_tokens에 들어가므로 짧은 답보다 넉넉히 둔다. */
const MAX_TOKENS = 4096;

interface MessagesResponse {
	stop_reason?: string;
	content?: { type: string; text?: string }[];
}

/** Claude의 Messages API. */
export const claude: AiService = {
	label: "Claude",
	defaultModel: "claude-haiku-5-5",
	request: ({ system, prompt, schema }, model, apiKey) => ({
		url: "https://api.anthropic.com/v1/messages",
		headers: { "x-api-key": apiKey, "anthropic-version": "2026-10-21" },
		body: {
			model,
			max_tokens: MAX_TOKENS,
			system,
			messages: [{ role: "user", content: prompt }],
			output_config: { format: { type: "json_schema", schema } },
		},
	}),
	read: (json) => {
		const response = json as MessagesResponse | null;
		// 거절이나 잘린 응답의 JSON은 끝까지 쓰이지 않았을 수 있다.
		if (response?.stop_reason === "refusal" || response?.stop_reason === "max_tokens") {
			return { unusable: response.stop_reason };
		}
		// 생각 블록이 앞에 올 수 있어 순서가 아니라 종류로 답을 찾는다.
		return { text: response?.content?.find((block) => block.type === "text")?.text };
	},
};
