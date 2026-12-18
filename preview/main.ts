import { mount } from "svelte";
import {
	isShelfBasis,
	type ReadingAction,
	type ReadingStatus,
	type ShelfBasis,
	type ShelfBook,
	type StatusShelf,
} from "../src/core/armarium";
import Bookshelf from "../src/ui/Bookshelf.svelte";
import { coverColorLoader } from "../src/ui/cover-color";
import { PREVIEW_CATEGORY_SHELVES, PREVIEW_SHELVES, PREVIEW_TAG_SHELVES } from "./fixtures";

const app = document.getElementById("app");
if (!app) throw new Error("#app 요소가 없습니다.");
// 미리보기에는 requestUrl이 없어 fetch로 표지를 받는다. YES24 이미지 서버는 교차 출처 요청을 허용한다.
const loadCoverColor = coverColorLoader(async (url) => {
	const response = await fetch(url);
	return { status: response.status, bytes: await response.arrayBuffer() };
});
/** 명령을 쓴 뒤의 독서 상태. 날짜 규칙은 핵심 모듈 테스트가 확인하므로 미리보기는 책을 선반 사이로 옮기기만 한다. */
const ACTION_STATUS: Record<ReadingAction, ReadingStatus> = {
	purchase: "purchased",
	"start-reading": "reading",
	finish: "finished",
	abandon: "abandoned",
	"start-rereading": "reading",
};
/** 플러그인의 책장은 책 노트 modify 이벤트를 300ms 모아 다시 그린다. 그 지연을 흉내 낸다. */
const REFRESH_DELAY_MS = 300;

const params = new URLSearchParams(location.search);
// ?basis=category나 ?basis=tag로 처음 그릴 선반 기준을 고른다.
const requested = params.get("basis");
let basis: ShelfBasis = isShelfBasis(requested) ? requested : "status";
let shelves: StatusShelf[] = PREVIEW_SHELVES;
/** 카테고리와 태그 선반은 고정 데이터라 독서 상태를 바꿔도 그대로다. */
const shelvesOf = (basis: ShelfBasis) =>
	basis === "status" ? shelves : basis === "category" ? PREVIEW_CATEGORY_SHELVES : PREVIEW_TAG_SHELVES;
const bookshelf = mount(Bookshelf, {
	target: app,
	props: {
		loadCoverColor,
		onReadingAction: async (path: string, action: ReadingAction) => {
			const status = ACTION_STATUS[action];
			const book = shelves.flatMap((shelf) => shelf.books).find((b) => b.path === path);
			if (!book) return false;
			setTimeout(() => {
				// 옮긴 책은 새 선반 맨 앞에 놓는다. 오늘 날짜가 들어가 최근 책이 되기 때문이다.
				shelves = shelves.map((shelf) => ({
					...shelf,
					books: [
						...(shelf.status === status ? [{ ...book, status }] : []),
						...shelf.books.filter((b) => b.path !== path),
					],
				}));
				bookshelf.setShelves(shelvesOf(basis), basis);
			}, REFRESH_DELAY_MS);
			return true;
		},
		onToggleFavorite: async (path: string) =>
			updateBook(path, (b) => ({ ...b, favorite: b.favorite ? undefined : true })),
		// 평점, 리뷰, 인용문 규칙은 핵심 모듈 테스트가 확인하므로 미리보기는 꺼낸 책 값만 바꾼다.
		// 미리보기 책에는 쪽수가 없어 300쪽 책으로 보고 진행률만 바꾼다.
		onSaveCurrentPage: async (path: string, page: number) =>
			updateBook(path, (b) => ({ ...b, progress: Math.min(1, page / 300) })),
		onSaveRating: async (path: string, rating: number | undefined) => updateBook(path, (b) => ({ ...b, rating })),
		onSaveReview: async (path: string, review: string) =>
			updateBook(path, (b) => ({ ...b, review: review.trim() || undefined })),
		onAddQuote: async (path: string, text: string, page: number) =>
			updateBook(path, (b) => ({ ...b, quotes: [...(b.quotes ?? []), { page, text: text.trim() }] })),
		onBasisChange: (next: ShelfBasis) => {
			basis = next;
			bookshelf.setShelves(shelvesOf(basis), basis);
		},
		// 플러그인은 확인 창을 거친 뒤 책 노트를 지운다. 미리보기에는 Obsidian 창이 없어 확인 없이 책장에서 빼기만 한다.
		onDeleteBook: async (book: ShelfBook) => {
			setTimeout(() => {
				shelves = shelves.map((shelf) => ({ ...shelf, books: shelf.books.filter((b) => b.path !== book.path) }));
				bookshelf.setShelves(shelvesOf(basis), basis);
			}, REFRESH_DELAY_MS);
		},
	},
});

/** 책 하나를 고쳐 책장을 다시 그린다. */
function updateBook(path: string, update: (book: ShelfBook) => ShelfBook): boolean {
	shelves = shelves.map((shelf) => ({ ...shelf, books: shelf.books.map((b) => (b.path === path ? update(b) : b)) }));
	bookshelf.setShelves(shelvesOf(basis), basis);
	return true;
}
bookshelf.setShelves(shelvesOf(basis), basis);
// 꺼낸 책과 상세 패널도 스크린숏에 담기도록 책 하나를 실제 클릭으로 꺼낸다. 선반은 다음 화면 갱신에 그려진다.
// ?pull=<제목>으로 꺼낼 책을 고르고, 주지 않으면 즐겨찾기 선반을 뺀 첫 책을 꺼낸다. ?pull=로 비우면 아무 책도 꺼내지 않는다.
const pull = params.get("pull");
requestAnimationFrame(() => {
	if (pull === "") return;
	const books = [...document.querySelectorAll<HTMLElement>(".armarium-book")];
	const target =
		pull === null
			? books.find((book) => !book.closest('[data-shelf="favorite"]'))
			: books.find((book) => book.title === pull);
	if (!target) throw new Error(`미리보기에 없는 책입니다: ${pull}`);
	target.click();
});
