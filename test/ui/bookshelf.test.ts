// @vitest-environment jsdom
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PREVIEW_SHELVES } from "../../preview/fixtures";
import type { ReadingStatus, StatusShelf } from "../../src/core/armarium";
import Bookshelf from "../../src/ui/Bookshelf.svelte";

// 책을 꺼내고 되돌리는 조작 규칙만 확인한다. 3D 모양, 애니메이션, 표지 대표색은 미리보기와 Obsidian에서 눈으로 본다.
const BOOK = "사피엔스";
const OTHER_BOOK = "소년이 온다";

function find<T extends HTMLElement = HTMLElement>(selector: string): T {
	const element = document.querySelector<T>(selector);
	if (!element) throw new Error(`요소가 없습니다: ${selector}`);
	return element;
}

function bookNamed(title: string): HTMLElement {
	return find(`.armarium-book[title="${title}"]`);
}

function click(element: HTMLElement): void {
	element.click();
	flushSync();
}

function press(element: HTMLElement, key: string): void {
	element.focus();
	element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
	flushSync();
}

/** 꺼낸 책들의 제목. 책이 두 권 이상 함께 꺼내지는 잘못도 드러나도록 모두 모은다. */
function pulledTitles(): string[] {
	return [...document.querySelectorAll<HTMLElement>('.armarium-book[aria-pressed="true"]')].map((book) => book.title);
}

/** 화면에 있는 상세 패널들의 책 제목. */
function detailTitles(): (string | null)[] {
	return [...document.querySelectorAll(".armarium-book-detail-title")].map((title) => title.textContent);
}

function expectPulled(...titles: string[]): void {
	expect(pulledTitles()).toEqual(titles);
	expect(detailTitles()).toEqual(titles);
}

function without(title: string): StatusShelf[] {
	return PREVIEW_SHELVES.map((shelf) => ({ ...shelf, books: shelf.books.filter((book) => book.title !== title) }));
}

/** 책을 즐겨찾기에 추가한 선반 목록. */
function favorited(title: string, shelves: StatusShelf[] = PREVIEW_SHELVES): StatusShelf[] {
	return shelves.map((shelf) => ({
		...shelf,
		books: shelf.books.map((book) => (book.title === title ? { ...book, favorite: true } : book)),
	}));
}

/** 선반 하나에 놓인 책. 즐겨찾기한 책은 두 선반에 놓여 제목만으로는 어느 자리인지 알 수 없다. */
function bookOnShelf(shelf: string, title: string): HTMLElement {
	return find(`.armarium-book-slot[data-shelf="${shelf}"] .armarium-book[title="${title}"]`);
}

/** 책의 독서 상태를 바꿔 그 상태의 선반으로 옮긴 선반 목록. */
function moved(title: string, status: ReadingStatus): StatusShelf[] {
	const book = PREVIEW_SHELVES.flatMap((shelf) => shelf.books).find((b) => b.title === title);
	if (!book) throw new Error(`미리보기 자료에 없는 책입니다: ${title}`);
	return without(title).map((shelf) =>
		shelf.status === status ? { ...shelf, books: [{ ...book, status }, ...shelf.books] } : shelf,
	);
}

// 화면 폭에 따라 상세 패널을 그리는 자리가 달라서 같은 조작 규칙을 두 배치에서 모두 확인한다.
describe.each([
	{ name: "패널이 책장 옆에 놓이는 넓은 화면", width: 1000, belowShelf: false },
	{ name: "패널이 선반 아래에 놓이는 좁은 화면", width: 390, belowShelf: true },
])("책장 조작: $name", ({ width, belowShelf }) => {
	let bookshelf: { setShelves: (shelves: StatusShelf[], basis: "status") => void };
	const onToggleFavorite = vi.fn(async () => true);

	function setShelves(shelves: StatusShelf[]): void {
		bookshelf.setShelves(shelves, "status");
		flushSync();
	}

	beforeEach(() => {
		// jsdom은 화면 배치를 계산하지 않아 폭이 늘 0이고, 배치와 스크롤에 쓰는 브라우저 기능도 없다.
		vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe(): void {}
				unobserve(): void {}
				disconnect(): void {}
			},
		);
		vi.stubGlobal("matchMedia", () => ({ matches: true }));
		vi.stubGlobal("CSS", { escape: (value: string) => value.replace(/["\\]/g, "\\$&") });
		Element.prototype.scrollIntoView = () => {};

		bookshelf = mount(Bookshelf, { target: document.body, props: { onToggleFavorite } });
		onToggleFavorite.mockClear();
		setShelves(PREVIEW_SHELVES);
	});

	afterEach(async () => {
		await unmount(bookshelf);
		document.body.replaceChildren();
		Reflect.deleteProperty(Element.prototype, "scrollIntoView");
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("처음에는 꺼낸 책과 상세 패널이 없다", () => {
		expectPulled();
	});

	it("양장본에만 표지판 안쪽으로 들어간 속지와 머리띠를 그린다", () => {
		const hardcover = bookNamed("어린 왕자");
		const other = bookNamed(BOOK);

		expect(hardcover.classList.contains("hardcover")).toBe(true);
		expect(hardcover.querySelector(".page-top")).not.toBeNull();
		expect(other.classList.contains("hardcover")).toBe(false);
		expect(other.querySelector(".page-top")).toBeNull();
	});

	it("책을 누르면 그 책을 꺼내고 상세 패널에 제목을 보여 준다", () => {
		click(bookNamed(BOOK));

		expectPulled(BOOK);
		expect(find(".armarium-book-detail").classList.contains("below-shelf")).toBe(belowShelf);
	});

	it.each(["Enter", " "])("책에서 %j 키를 누르면 그 책을 꺼낸다", (key) => {
		press(bookNamed(BOOK), key);

		expectPulled(BOOK);
	});

	it("다른 책을 누르면 꺼낸 책이 그 책으로 바뀐다", () => {
		click(bookNamed(BOOK));
		click(bookNamed(OTHER_BOOK));

		expectPulled(OTHER_BOOK);
	});

	it("꺼낸 책을 다시 누르면 제자리로 돌아간다", () => {
		click(bookNamed(BOOK));
		click(bookNamed(BOOK));

		expectPulled();
	});

	it.each([
		["선반의 빈 곳", ".armarium-shelf-row"],
		["책장 바깥의 빈 곳", ".armarium-bookshelf-layout"],
	])("%s을 누르면 꺼낸 책이 제자리로 돌아간다", (_name, selector) => {
		click(bookNamed(BOOK));
		click(find(selector));

		expectPulled();
	});

	it("책에서 Esc를 누르면 꺼낸 책이 제자리로 돌아간다", () => {
		click(bookNamed(BOOK));
		press(bookNamed(BOOK), "Escape");

		expectPulled();
	});

	it("상세 패널에서 Esc를 누르면 책이 제자리로 돌아가고 초점이 그 책으로 옮겨 간다", () => {
		click(bookNamed(BOOK));
		press(find(".armarium-book-detail button"), "Escape");

		expectPulled();
		expect(document.activeElement).toBe(bookNamed(BOOK));
	});

	it("상세 패널 안을 누르면 꺼낸 책이 그대로 남는다", () => {
		click(bookNamed(BOOK));
		click(find(".armarium-book-detail"));
		click(find(".armarium-book-detail button"));

		expectPulled(BOOK);
	});

	it("선반을 새로 받아도 꺼낸 책이 남는다", () => {
		click(bookNamed(BOOK));
		setShelves(structuredClone(PREVIEW_SHELVES));

		expectPulled(BOOK);
	});

	it("꺼낸 책이 다른 선반으로 옮겨 가도 꺼낸 채로 남는다", () => {
		click(bookNamed(BOOK));
		setShelves(moved(BOOK, "finished"));

		expectPulled(BOOK);
		expect(find(".armarium-book-slot.pulled").dataset.shelf).toBe("status:finished");
	});

	it("즐겨찾기한 책을 맨 위 즐겨찾기 선반과 원래 선반에 함께 놓는다", () => {
		setShelves(favorited(BOOK));

		expect(find(".armarium-shelf-label").textContent).toMatch(/^즐겨찾기/);
		expect(bookOnShelf("favorite", BOOK)).not.toBeNull();
		expect(bookOnShelf("status:reading", BOOK)).not.toBeNull();
	});

	it("즐겨찾기한 책을 독서 상태 선반에서 꺼내 상태를 바꾸면 즐겨찾기 선반이 아니라 새 상태의 선반으로 따라간다", () => {
		setShelves(favorited(BOOK));
		click(bookOnShelf("status:reading", BOOK));
		setShelves(favorited(BOOK, moved(BOOK, "finished")));

		expectPulled(BOOK);
		expect(find(".armarium-book-slot.pulled").dataset.shelf).toBe("status:finished");
	});

	it("즐겨찾기 선반에서 꺼낸 책은 상태를 바꿔도 즐겨찾기 선반에 남는다", () => {
		setShelves(favorited(BOOK));
		click(bookOnShelf("favorite", BOOK));
		setShelves(favorited(BOOK, moved(BOOK, "finished")));

		expectPulled(BOOK);
		expect(find(".armarium-book-slot.pulled").dataset.shelf).toBe("favorite");
	});

	it("즐겨찾기 선반에서 꺼낸 책을 즐겨찾기에서 빼면 원래 선반에서 꺼낸 채로 화면 안에 가져온다", () => {
		setShelves(favorited(BOOK));
		click(bookOnShelf("favorite", BOOK));
		const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
		setShelves(PREVIEW_SHELVES);

		expectPulled(BOOK);
		const slot = find(".armarium-book-slot.pulled");
		expect(slot.dataset.shelf).toBe("status:reading");
		expect(scrolled.mock.contexts).toContain(slot);
	});

	it("즐겨찾기에서 뺐다가 다시 추가해도 꺼낸 책이 맨 위 선반으로 튀지 않는다", () => {
		setShelves(favorited(BOOK));
		click(bookOnShelf("favorite", BOOK));
		setShelves(PREVIEW_SHELVES);
		setShelves(favorited(BOOK));

		expectPulled(BOOK);
		expect(find(".armarium-book-slot.pulled").dataset.shelf).toBe("status:reading");
	});

	it("상세 패널의 즐겨찾기 버튼은 지금 상태를 보여 주고 누르면 꺼낸 책의 경로를 넘긴다", () => {
		click(bookNamed(BOOK));
		const button = () => find('.armarium-book-detail button[aria-label="즐겨찾기"]');
		expect(button().getAttribute("aria-pressed")).toBe("false");

		click(button());
		expect(onToggleFavorite).toHaveBeenCalledExactlyOnceWith(`armarium/${BOOK}.md`);

		setShelves(favorited(BOOK));
		expect(button().getAttribute("aria-pressed")).toBe("true");
	});

	it("꺼낸 책이 목록에서 사라지면 상세 패널도 사라진다", () => {
		click(bookNamed(BOOK));
		setShelves(without(BOOK));

		expectPulled();
	});
});
