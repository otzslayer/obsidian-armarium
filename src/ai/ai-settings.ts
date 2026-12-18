import type { SelectedAi } from "./book-ai";
import { AI_SERVICES, type AiServiceId } from "./services";

/** data.json에 남는 AI 서비스 설정. 키 값은 비밀 저장소에 있고 여기에는 비밀의 이름만 남긴다. */
export interface AiSettings {
	/** 카테고리와 태그를 만들 AI 서비스. 고르지 않은 서비스로는 요청을 보내지 않는다. */
	aiService: AiServiceId;
	claudeSecretName: string;
	/** 모델을 비워 두면 그 서비스의 기본 모델을 쓴다. */
	claudeModel: string;
	openaiSecretName: string;
	openaiModel: string;
	geminiSecretName: string;
	geminiModel: string;
}

/** 서비스마다 키와 모델을 저장하는 속성. 서비스를 바꿨다 돌아와도 앞서 넣은 값을 다시 쓴다. */
export const AI_SETTING_KEYS = {
	claude: { secretName: "claudeSecretName", model: "claudeModel" },
	openai: { secretName: "openaiSecretName", model: "openaiModel" },
	gemini: { secretName: "geminiSecretName", model: "geminiModel" },
} as const satisfies Record<AiServiceId, { secretName: keyof AiSettings; model: keyof AiSettings }>;

export const DEFAULT_AI_SETTINGS: AiSettings = {
	aiService: "claude",
	claudeSecretName: "",
	claudeModel: "",
	openaiSecretName: "",
	openaiModel: "",
	geminiSecretName: "",
	geminiModel: "",
};

/** 설정에서 고른 AI 서비스와 그 키, 모델. secret은 비밀의 이름으로 값을 찾고 없으면 빈 문자열을 돌려준다. */
export function selectedAi(settings: AiSettings, secret: (name: string) => string): SelectedAi {
	const service = AI_SERVICES[settings.aiService];
	const keys = AI_SETTING_KEYS[settings.aiService];
	return { service, apiKey: secret(settings[keys.secretName]), model: settings[keys.model] || service.defaultModel };
}
