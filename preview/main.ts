import { mount } from "svelte";
import type { ReadingStatus, Shelf, ShelfBook } from "../src/core/armarium";
import Bookshelf from "../src/ui/Bookshelf.svelte";
import { coverColorLoader } from "../src/ui/cover-color";

// 선반 계산은 핵심 모듈 시험이 확인하므로 여기서는 화면 모양을 볼 수 있는 고정 데이터만 넣는다.
const WANT_TO_READ_TITLES = [
	"작별하지 않는다",
	"불편한 편의점",
	"이처럼 사소한 것들",
	"도둑맞은 집중력",
	"세이노의 가르침",
	"아주 희미한 빛으로도",
	"모순",
	"호모 데우스",
	"총, 균, 쇠",
	"코스모스",
	"이기적 유전자",
	"클린 코드: 애자일 소프트웨어 장인 정신",
	"객체지향의 사실과 오해",
	"데이터 중심 애플리케이션 설계",
	"오브젝트",
	"리팩터링 2판",
	"실용주의 프로그래머",
	"단위 테스트",
	"도메인 주도 설계",
	"함께 자라기",
];

const book = (title: string): ShelfBook => ({
	path: `armarium/${title}.md`,
	title,
	status: "reading",
	spine: { kind: "synthetic" },
	thickness: 20,
	readings: [],
});
/** 선반에 놓은 책의 독서 상태를 그 선반의 상태로 맞춘다. */
const onShelf = (status: ReadingStatus, books: ShelfBook[]): Shelf => ({
	status,
	books: books.map((b) => ({ ...b, status })),
});
const image = (url: string) => ({ spine: { kind: "image", url } }) as const;

/** 실제 책등 이미지와 두께(mm)가 있는 책. 이미지는 YES24 주소에서 불러온다. */
const SPINE_BOOKS: ShelfBook[] = [
	{
		...book("사피엔스"),
		...image("https://image.yes24.com/goods/23030284/SIDE/L"),
		thickness: 35,
		progress: 0.4,
		// 상세 패널에 보일 값을 모두 채운 책. 미리보기를 열면 이 책을 꺼낸다.
		authors: ["유발 하라리"],
		translators: ["조현욱"],
		originalTitle: "Sapiens: A Brief History of Humankind",
		category: "역사",
		tags: ["human-evolution", "world-history", "anthropology"],
		coverUrl: "https://image.yes24.com/goods/23030284/L",
		readings: [
			{ startDate: "2019-03-02", endDate: "2019-04-20" },
			{ endDate: "2022-01-05" },
			{ startDate: "2026-11-01" },
		],
	},
	{ ...book("소년이 온다"), ...image("https://image.yes24.com/goods/13137546/SIDE/L"), thickness: 20, progress: 1 },
	{
		...book("불러오지 못한 책등"),
		...image("https://invalid.example/side.jpg"),
		authors: ["한강"],
		coverUrl: "https://image.yes24.com/goods/13137546/L",
		thickness: 15,
	},
];

/** 표지 대표색으로 그리는 합성 책등. 표지는 YES24 주소에서 불러온다. */
const SYNTHETIC_BOOKS: ShelfBook[] = [
	{
		...book("어린 왕자"),
		authors: ["생텍쥐페리"],
		coverUrl: "https://image.yes24.com/goods/1457563/L",
		progress: 0.15,
	},
	{
		...book("현대사회학"),
		authors: ["앤서니 기든스", "필립 서튼"],
		coverUrl: "https://image.yes24.com/goods/58666318/L",
		thickness: 60,
	},
	{
		...book("Norwegian Wood"),
		authors: ["Lars Mytting"],
		coverUrl: "https://image.yes24.com/goods/191884785/L",
		thickness: 15.4,
	},
	{
		...book("Get Your Hands Dirty on Clean Architecture"),
		authors: ["Tom Hombergs"],
		coverUrl: "https://image.yes24.com/goods/120413897/L",
		thickness: 9,
		progress: 0.7,
	},
	{ ...book("표지 없는 책"), authors: ["저자 미상"], thickness: 30 },
];

const shelves: Shelf[] = [
	onShelf("reading", [...SPINE_BOOKS, ...SYNTHETIC_BOOKS]),
	onShelf("want-to-read", WANT_TO_READ_TITLES.map(book)),
	onShelf("finished", ["희랍어 시간", "바람이 분다, 가라", "1984"].map(book)),
	onShelf("abandoned", []),
];

const app = document.getElementById("app");
if (!app) throw new Error("#app 요소가 없습니다.");
// 미리보기에는 requestUrl이 없어 fetch로 표지를 받는다. YES24 이미지 서버는 교차 출처 요청을 허용한다.
const loadCoverColor = coverColorLoader(async (url) => {
	const response = await fetch(url);
	return { status: response.status, bytes: await response.arrayBuffer() };
});
mount(Bookshelf, { target: app, props: { loadCoverColor } }).setShelves(shelves);
// 꺼낸 책과 상세 패널도 스크린숏에 담기도록 첫 책을 실제 클릭으로 꺼낸다. 선반은 다음 화면 갱신에 그려진다.
requestAnimationFrame(() => document.querySelector<HTMLElement>(".armarium-book")?.click());
