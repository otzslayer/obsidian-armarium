import { requestUrl } from "obsidian";
import type { HttpGet } from "../sources/yes24";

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
