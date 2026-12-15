/** 응답을 받는 HTTP 함수. Obsidian에서는 requestUrl로, 시험에서는 저장한 응답으로 채운다. */
export type HttpGet = (request: { url: string; headers: Record<string, string> }) => Promise<{
	status: number;
	json: unknown;
}>;
