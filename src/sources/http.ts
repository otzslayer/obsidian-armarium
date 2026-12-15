/** 응답을 받는 HTTP 함수. Obsidian에서는 requestUrl로, 테스트에서는 저장한 응답으로 채운다. */
export type HttpGet = (request: { url: string; headers: Record<string, string> }) => Promise<{
	status: number;
	json: unknown;
}>;

/** 이미지처럼 JSON이 아닌 응답을 바이트로 받는 HTTP 함수. Obsidian에서는 requestUrl로 채운다. */
export type HttpGetBytes = (url: string) => Promise<{ status: number; bytes: ArrayBuffer }>;

/** JSON 본문을 보내고 응답을 받는 HTTP 함수. Obsidian에서는 requestUrl로, 테스트에서는 정해 둔 응답으로 채운다. */
export type HttpPost = (request: { url: string; headers: Record<string, string>; body: string }) => Promise<{
	status: number;
	json: unknown;
}>;
