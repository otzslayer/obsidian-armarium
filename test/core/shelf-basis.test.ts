import { beforeEach, describe, expect, it } from "vitest";
import { type Armarium, isShelfBasis, type Shelf } from "../../src/core/armarium";
import type { Frontmatter } from "../../src/core/vault-port";
import { testArmarium } from "../fakes/armarium";
import { MemoryVault } from "../fakes/memory-vault";

/** 선반마다 이름과 책 제목. 미분류와 태그 없음 선반은 이름이 null이다. */
function titlesOf(shelves: Shelf[]): [string | null, string[]][] {
	return shelves.map((shelf) => {
		const name = "status" in shelf ? shelf.status : "category" in shelf ? shelf.category : shelf.tag;
		return [name, shelf.books.map((book) => book.title)];
	});
}

describe("카테고리 선반", () => {
	let vault: MemoryVault;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		// 가나다순과 다른 순서로 둔 설정의 카테고리 목록.
		armarium = testArmarium({ vault, categories: () => ["인문", "역사", "경제 경영"] });
	});

	async function addNote(name: string, frontmatter: Frontmatter): Promise<void> {
		await vault.createNote(`armarium/${name}.md`, { title: name, status: "reading", ...frontmatter }, "## 인용\n");
	}

	it("설정의 카테고리 목록 순서로 선반을 놓고 책이 없는 카테고리 선반은 돌려주지 않는다", async () => {
		await addNote("총, 균, 쇠", { category: "역사" });
		await addNote("자본주의", { category: "경제 경영" });

		expect(titlesOf(await armarium.listShelves("category"))).toEqual([
			["역사", ["총, 균, 쇠"]],
			["경제 경영", ["자본주의"]],
		]);
	});

	it("목록에 없는 카테고리는 목록 순서 뒤에 가나다순으로 놓는다", async () => {
		await addNote("코스모스", { category: "자연과학" });
		await addNote("총, 균, 쇠", { category: "역사" });
		await addNote("월간 잡지", { category: "잡지" });
		await addNote("살림", { category: "가정 살림" });

		expect(titlesOf(await armarium.listShelves("category")).map(([name]) => name)).toEqual([
			"역사",
			"가정 살림",
			"자연과학",
			"잡지",
		]);
	});

	it("카테고리가 빈 책은 맨 끝의 미분류 선반에 모은다", async () => {
		await addNote("속성 없음", {});
		await addNote("널 값", { category: null });
		await addNote("공백", { category: "  " });
		await addNote("총, 균, 쇠", { category: "역사" });
		// 카테고리 이름이 미분류여도 이름 없는 미분류 선반과 섞이지 않는다.
		await addNote("이름이 미분류", { category: "미분류" });

		expect(titlesOf(await armarium.listShelves("category"))).toEqual([
			["역사", ["총, 균, 쇠"]],
			["미분류", ["이름이 미분류"]],
			[null, ["공백", "널 값", "속성 없음"]],
		]);
	});

	it("선반 안의 책은 날짜와 관계없이 제목 가나다순으로 놓는다", async () => {
		await addNote("다정한 것", { category: "인문", start_date: "2026-12-01" });
		await addNote("가면", { category: "인문", start_date: "2020-01-01" });
		await addNote("나무", { category: "인문", status: "finished", end_date: "2026-11-01" });

		expect(titlesOf(await armarium.listShelves("category"))).toEqual([["인문", ["가면", "나무", "다정한 것"]]]);
	});

	it("독서 상태가 없거나 정해진 값이 아닌 노트는 놓지 않는다", async () => {
		await vault.createNote("armarium/상태 없음.md", { title: "상태 없음", category: "역사" }, "");
		await addNote("옛 형식", { status: "📖 읽는 중", category: "역사" });

		expect(await armarium.listShelves("category")).toEqual([]);
	});

	it("설정의 카테고리 목록이 비어 있으면 기본 목록 순서를 쓴다", async () => {
		armarium = testArmarium({ vault, categories: () => [] });
		// 기본 목록에서는 청소년이 중고등학습서보다 앞이고, 가나다순으로는 뒤다.
		await addNote("수학", { category: "중고등학습서" });
		await addNote("성장 소설", { category: "청소년" });

		expect(titlesOf(await armarium.listShelves("category")).map(([name]) => name)).toEqual(["청소년", "중고등학습서"]);
	});
});

describe("태그 선반", () => {
	let vault: MemoryVault;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		armarium = testArmarium({ vault });
	});

	async function addNote(name: string, frontmatter: Frontmatter): Promise<void> {
		await vault.createNote(`armarium/${name}.md`, { title: name, status: "reading", ...frontmatter }, "## 인용\n");
	}

	it("태그가 여러 개인 책은 각 태그 선반에 모두 놓고 선반은 태그 이름 가나다순이다", async () => {
		await addNote("사피엔스", { tags: ["world-history", "anthropology"] });
		await addNote("총, 균, 쇠", { tags: ["world-history", "geography"] });

		expect(titlesOf(await armarium.listShelves("tag"))).toEqual([
			["anthropology", ["사피엔스"]],
			["geography", ["총, 균, 쇠"]],
			["world-history", ["사피엔스", "총, 균, 쇠"]],
		]);
	});

	it("태그가 하나도 없는 책은 맨 끝의 태그 없음 선반에 모은다", async () => {
		await addNote("속성 없음", {});
		await addNote("빈 목록", { tags: [] });
		await addNote("빈 값", { tags: [" ", null] });
		await addNote("코스모스", { tags: ["astronomy"] });

		expect(titlesOf(await armarium.listShelves("tag"))).toEqual([
			["astronomy", ["코스모스"]],
			[null, ["빈 값", "빈 목록", "속성 없음"]],
		]);
	});

	it("책 노트에 같은 태그가 두 번 적혀도 그 선반에는 한 번만 놓는다", async () => {
		await addNote("코스모스", { tags: ["astronomy", "astronomy"] });

		expect(titlesOf(await armarium.listShelves("tag"))).toEqual([["astronomy", ["코스모스"]]]);
	});

	it("선반 안의 책은 날짜와 관계없이 제목 가나다순으로 놓는다", async () => {
		await addNote("다정한 것", { tags: ["essay"], status: "want-to-read", created: "2026-12-01" });
		await addNote("가면", { tags: ["essay"], status: "want-to-read", created: "2020-01-01" });
		await addNote("나무", { tags: ["essay"], status: "abandoned", end_date: "2026-11-01" });

		expect(titlesOf(await armarium.listShelves("tag"))).toEqual([["essay", ["가면", "나무", "다정한 것"]]]);
	});

	it("속성 패널에서 태그를 목록 대신 글자 하나로 적은 책도 그 태그 선반에 놓는다", async () => {
		await addNote("코스모스", { tags: "astronomy" });

		expect(titlesOf(await armarium.listShelves("tag"))).toEqual([["astronomy", ["코스모스"]]]);
	});
});

describe("선반 기준 판별", () => {
	it.each([
		["status", true],
		["category", true],
		["tag", true],
		["tags", false],
		[undefined, false],
	])("%s → %s", (value, expected) => {
		expect(isShelfBasis(value)).toBe(expected);
	});
});
