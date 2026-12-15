import { mount } from "svelte";
import Bookshelf from "../src/ui/Bookshelf.svelte";
import { coverColorLoader } from "../src/ui/cover-color";
import { PREVIEW_SHELVES } from "./fixtures";

const app = document.getElementById("app");
if (!app) throw new Error("#app 요소가 없습니다.");
// 미리보기에는 requestUrl이 없어 fetch로 표지를 받는다. YES24 이미지 서버는 교차 출처 요청을 허용한다.
const loadCoverColor = coverColorLoader(async (url) => {
	const response = await fetch(url);
	return { status: response.status, bytes: await response.arrayBuffer() };
});
mount(Bookshelf, { target: app, props: { loadCoverColor } }).setShelves(PREVIEW_SHELVES);
// 꺼낸 책과 상세 패널도 스크린숏에 담기도록 책 하나를 실제 클릭으로 꺼낸다. 선반은 다음 화면 갱신에 그려진다.
// ?pull=<제목>으로 꺼낼 책을 고르고, 주지 않으면 첫 책을 꺼낸다. ?pull=로 비우면 아무 책도 꺼내지 않는다.
const pull = new URLSearchParams(location.search).get("pull");
requestAnimationFrame(() => {
	if (pull === "") return;
	const books = [...document.querySelectorAll<HTMLElement>(".armarium-book")];
	const target = pull === null ? books[0] : books.find((book) => book.title === pull);
	if (!target) throw new Error(`미리보기에 없는 책입니다: ${pull}`);
	target.click();
});
