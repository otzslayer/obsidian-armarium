import type { CategoryShelf, ReadingStatus, ShelfBook, StatusShelf, TagShelf } from "../src/core/armarium";

// 선반 계산은 핵심 모듈 테스트가 확인하므로 여기서는 화면 모양을 볼 수 있는 고정 데이터만 넣는다.
const WANT_TO_READ_TITLES = [
	"이처럼 사소한 것들",
	"도둑맞은 집중력",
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
const onShelf = (status: ReadingStatus, books: ShelfBook[]): StatusShelf => ({
	basis: "status",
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
		// 책 높이(mm)는 test/fixtures/yes24의 상세 응답 length 값이다.
		height: 215,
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
	{
		...book("소년이 온다"),
		...image("https://image.yes24.com/goods/13137546/SIDE/L"),
		thickness: 20,
		height: 224,
		progress: 1,
		favorite: true,
	},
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
		height: 215,
		progress: 0.15,
		favorite: true,
		binding: "hardcover",
	},
	{
		...book("현대사회학"),
		authors: ["앤서니 기든스", "필립 서튼"],
		coverUrl: "https://image.yes24.com/goods/58666318/L",
		thickness: 60,
		height: 244,
	},
	{
		...book("Norwegian Wood"),
		authors: ["Lars Mytting"],
		coverUrl: "https://image.yes24.com/goods/191884785/L",
		thickness: 15.4,
		height: 236,
	},
	{
		...book("Get Your Hands Dirty on Clean Architecture"),
		authors: ["Tom Hombergs"],
		coverUrl: "https://image.yes24.com/goods/120413897/L",
		thickness: 9,
		favorite: true,
		height: 235,
		progress: 0.7,
	},
	{ ...book("표지 없는 책"), authors: ["저자 미상"], thickness: 30 },
];

/** 미리보기 책장에 꽂는 선반. 꺼낸 책을 경로로 고르므로 책 노트 경로가 겹치면 안 된다. */
export const PREVIEW_SHELVES: StatusShelf[] = [
	onShelf("reading", [...SPINE_BOOKS, ...SYNTHETIC_BOOKS]),
	onShelf("purchased", ["작별하지 않는다", "불편한 편의점", "세이노의 가르침"].map(book)),
	onShelf("want-to-read", WANT_TO_READ_TITLES.map(book)),
	onShelf("finished", [
		{
			...book("희랍어 시간"),
			// 평점, 리뷰, 인용문을 채운 책. --pull "희랍어 시간"으로 꺼내 본다.
			authors: ["한강"],
			favorite: true,
			rating: 4.5,
			review: "말을 잃어 가는 사람과 빛을 잃어 가는 사람이 서로에게 닿는 이야기.",
			quotes: [
				{ page: 14, text: "침묵은 말보다 먼저 왔다." },
				{ page: 102, text: "그는 눈을 감았다.\n그리고 오래 기다렸다." },
			],
		},
		// 책등과 표지가 같은 책을 종이 표지와 양장본으로 나란히 두어 제본의 차이만 비교한다.
		...(["종이 표지", "양장본"] as const).map((title): ShelfBook => ({
			...book(title),
			thickness: 35,
			height: 215,
			...image("https://image.yes24.com/goods/23030284/SIDE/L"),
			coverUrl: "https://image.yes24.com/goods/23030284/L",
			...(title === "양장본" ? { binding: "hardcover" } : {}),
		})),
		...["바람이 분다, 가라", "1984"].map(book),
	]),
	onShelf("abandoned", []),
];

const [SAPIENS, BOY] = SPINE_BOOKS;
const [LITTLE_PRINCE, SOCIOLOGY] = SYNTHETIC_BOOKS;
const GUNS: ShelfBook = {
	...book("총, 균, 쇠"),
	status: "want-to-read",
	category: "역사",
	tags: ["world-history", "geography"],
};

/** 카테고리 기준 책장. 선반 순서와 책 순서는 핵심 모듈 테스트가 확인하므로 손으로 맞춰 둔다. */
export const PREVIEW_CATEGORY_SHELVES: CategoryShelf[] = [
	{ basis: "category", category: "사회 정치", books: [{ ...SOCIOLOGY, category: "사회 정치" }] },
	{ basis: "category", category: "역사", books: [SAPIENS, GUNS] },
	{ basis: "category", category: null, books: [BOY, LITTLE_PRINCE] },
];

/** 태그 기준 책장. 태그가 여러 개인 책은 선반마다 놓여 같은 경로가 여러 번 나온다. ?pull=사피엔스로 한 권만 꺼내지는지 본다. */
export const PREVIEW_TAG_SHELVES: TagShelf[] = [
	{ basis: "tag", tag: "anthropology", books: [SAPIENS] },
	{ basis: "tag", tag: "geography", books: [GUNS] },
	{ basis: "tag", tag: "human-evolution", books: [SAPIENS] },
	{ basis: "tag", tag: "world-history", books: [SAPIENS, GUNS] },
	{ basis: "tag", tag: null, books: [BOY, LITTLE_PRINCE, SOCIOLOGY] },
];
