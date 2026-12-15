import { mount } from "svelte";
import type { Shelf } from "../src/core/armarium";
import Bookshelf from "../src/ui/Bookshelf.svelte";

// 선반 계산은 핵심 모듈 시험이 확인하므로 여기서는 화면 모양을 볼 수 있는 고정 데이터만 넣는다.
const WANT_TO_READ_TITLES = [
	"작별하지 않는다",
	"불편한 편의점",
	"이처럼 사소한 것들",
	"도둑맞은 집중력",
	"세이노의 가르침",
	"아주 희미한 빛으로도",
	"모순",
	"사피엔스",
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

const book = (title: string) => ({ path: `armarium/${title}.md`, title });

/** 실제 책등 이미지와 두께(mm)가 있는 책. 이미지는 YES24 주소에서 불러온다. */
const SPINE_BOOKS = [
	{ ...book("사피엔스"), spineUrl: "https://image.yes24.com/goods/23030284/SIDE/L", thickness: 35 },
	{ ...book("소년이 온다"), spineUrl: "https://image.yes24.com/goods/13137546/SIDE/L", thickness: 20 },
	{ ...book("불러오지 못한 책등"), spineUrl: "https://invalid.example/side.jpg", thickness: 15 },
	{ ...book("Clean Architecture"), thickness: 9 },
];

const shelves: Shelf[] = [
	{ status: "reading", books: [...SPINE_BOOKS, book("채식주의자")] },
	{ status: "want-to-read", books: WANT_TO_READ_TITLES.map(book) },
	{ status: "finished", books: ["희랍어 시간", "바람이 분다, 가라", "1984"].map(book) },
	{ status: "abandoned", books: [] },
];

const app = document.getElementById("app");
if (!app) throw new Error("#app 요소가 없습니다.");
mount(Bookshelf, { target: app }).setShelves(shelves);
