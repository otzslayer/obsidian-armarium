import type { AiService } from "./services";

interface Interaction {
	status?: string;
	steps?: { type: string; content?: { type: string; text?: string }[] }[];
}

/** Gemini의 Interactions API. Google이 generateContent 대신 새 프로젝트에 권하는 API다. */
export const gemini: AiService = {
	label: "Gemini",
	defaultModel: "gemini-3.5-flash-lite",
	request: ({ system, prompt, schema }, model, apiKey) => ({
		url: "https://generativelanguage.googleapis.com/v1beta/interactions",
		headers: { "x-goog-api-key": apiKey },
		body: {
			model,
			// 기본값은 대화를 서버에 저장한다. 이어서 묻지 않으므로 책 정보를 남기지 않는다.
			store: false,
			system_instruction: system,
			input: prompt,
			// 생각 토큰도 들어가므로 짧은 답보다 넉넉히 둔다.
			generation_config: { max_output_tokens: 4096 },
			response_format: { type: "text", mime_type: "application/json", schema },
		},
	}),
	read: (json) => {
		const response = json as Interaction | null;
		if (response?.status !== "completed") return { unusable: response?.status ?? "응답 없음" };
		// 생각 단계가 앞에 올 수 있어 순서가 아니라 종류로 답을 찾는다.
		const output = response.steps?.find((step) => step.type === "model_output");
		return { text: output?.content?.find((part) => part.type === "text")?.text };
	},
};
