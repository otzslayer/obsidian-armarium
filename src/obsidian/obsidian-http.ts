import { requestUrl } from "obsidian";
import type { HttpGet, HttpGetBytes, HttpPost } from "../sources/http";

/**
 * requestUrl로 보내는 HTTP 함수. 한국 도서 API는 브라우저 교차 출처 요청을 막으므로 fetch를 쓰지 않는다.
 * 404와 401도 응답 본문의 오류 코드를 봐야 해서 throw: false로 받는다.
 */
export const obsidianHttp: HttpGet = async ({ url, headers }) => {
	const response = await requestUrl({ url, headers, throw: false });
	let json: unknown = null;
	try {
		json = response.json;
	} catch {
		// JSON이 아닌 오류 페이지는 상태 코드만으로 판단한다.
	}
	return { status: response.status, json };
};

/** requestUrl로 이미지를 바이트로 받는다. 상태 코드로 실패를 판단하도록 throw: false로 받는다. */
export const obsidianHttpBytes: HttpGetBytes = async (url) => {
	const response = await requestUrl({ url, throw: false });
	return { status: response.status, bytes: response.arrayBuffer };
};

/** requestUrl로 JSON 본문을 POST한다. 오류 응답의 본문도 읽도록 throw: false로 받는다. */
export const obsidianHttpPost: HttpPost = async ({ url, headers, body }) => {
	const response = await requestUrl({ url, method: "POST", headers, body, throw: false });
	let json: unknown = null;
	try {
		json = response.json;
	} catch {
		// JSON이 아닌 오류 페이지는 상태 코드만으로 판단한다.
	}
	return { status: response.status, json };
};
