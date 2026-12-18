import type { AiService } from "./services";

interface ResponsesResponse {
	status?: string;
	incomplete_details?: { reason?: string } | null;
	output?: { type: string; content?: { type: string; text?: string }[] }[];
}

/** OpenAI의 Responses API. */
export const openai: AiService = {
	label: "OpenAI",
	defaultModel: "gpt-6-luna",
	request: ({ system, prompt, schema }, model, apiKey) => ({
		url: "https://api.openai.com/v1/responses",
		headers: { authorization: `Bearer ${apiKey}` },
		body: {
			model,
			// 생각 토큰도 들어가므로 짧은 답보다 넉넉히 둔다.
			max_output_tokens: 4096,
			// 기본값은 응답을 서버에 저장한다. 이어서 묻지 않으므로 책 정보를 남기지 않는다.
			store: false,
			instructions: system,
			input: prompt,
			text: { format: { type: "json_schema", name: "answer", strict: true, schema } },
		},
	}),
	read: (json) => {
		const response = json as ResponsesResponse | null;
		if (response?.status !== "completed") {
			return { unusable: response?.incomplete_details?.reason ?? response?.status ?? "응답 없음" };
		}
		// 생각 항목이 앞에 올 수 있어 순서가 아니라 종류로 답을 찾는다.
		const content = response.output?.find((item) => item.type === "message")?.content;
		if (content?.some((part) => part.type === "refusal")) return { unusable: "refusal" };
		return { text: content?.find((part) => part.type === "output_text")?.text };
	},
};
