import { claude } from "./claude";
import { gemini } from "./gemini";
import { openai } from "./openai";

/** 서비스마다 다른 요청 형식으로 바꾸기 전의 질문 하나. */
export interface AiQuestion {
	system: string;
	prompt: string;
	/** 답이 따라야 할 JSON 스키마. */
	schema: Record<string, unknown>;
}

/** AI 서비스 하나의 요청 형식과 응답 형식. 프롬프트와 답 검사는 BookAi가 모든 서비스에 똑같이 한다. */
export interface AiService {
	/** 설정 화면과 오류 메시지에 쓰는 이름. */
	label: string;
	/** 설정에서 모델을 비워 두었을 때 쓰는 모델. */
	defaultModel: string;
	request(
		question: AiQuestion,
		model: string,
		apiKey: string,
	): { url: string; headers: Record<string, string>; body: Record<string, unknown> };
	/** 성공 응답에서 답이 적힌 글을 꺼낸다. 거절하거나 끝까지 쓰지 못한 응답이면 사유를 돌려준다. */
	read(json: unknown): { text: string | undefined } | { unusable: string };
}

export const AI_SERVICES = { claude, openai, gemini } satisfies Record<string, AiService>;

export type AiServiceId = keyof typeof AI_SERVICES;

export function isAiServiceId(value: unknown): value is AiServiceId {
	return typeof value === "string" && Object.keys(AI_SERVICES).includes(value);
}
