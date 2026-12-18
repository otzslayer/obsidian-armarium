import { beforeEach, describe, expect, it } from "vitest";
import { type Armarium, withFavoriteShelf } from "../../src/core/armarium";
import type { Frontmatter } from "../../src/core/vault-port";
import { testArmarium } from "../fakes/armarium";
import { MemoryVault } from "../fakes/memory-vault";

let vault: MemoryVault;
let armarium: Armarium;

beforeEach(() => {
	vault = new MemoryVault();
	armarium = testArmarium({ vault });
});

async function addNote(name: string, frontmatter: Frontmatter): Promise<void> {
	await vault.createNote(`armarium/${name}.md`, { title: name, ...frontmatter }, "## 인용\n");
}

describe("즐겨찾기 추가와 해제", () => {
	const PATH = "armarium/코스모스.md";

	it.each(["want-to-read", "purchased", "reading", "finished", "abandoned"])(
		"%s인 책을 즐겨찾기에 추가했다가 해제하면 책 노트가 처음과 같아진다",
		async (status) => {
			await addNote("코스모스", { status });

			expect(await armarium.toggleFavorite(PATH)).toEqual({ ok: true, favorite: true });
			expect(vault.note(PATH)?.frontmatter).toEqual({ title: "코스모스", status, favorite: true });

			expect(await armarium.toggleFavorite(PATH)).toEqual({ ok: true, favorite: false });
			expect(vault.note(PATH)?.frontmatter).toEqual({ title: "코스모스", status });
		},
	);

	it("속성 패널에서 체크를 푼 책은 즐겨찾기에 추가한다", async () => {
		await addNote("코스모스", { status: "reading", favorite: false });

		expect(await armarium.toggleFavorite(PATH)).toEqual({ ok: true, favorite: true });
	});

	it("책 노트가 아닌 노트는 거부한다", async () => {
		await vault.createNote("notes/일기.md", {}, "");

		expect(await armarium.toggleFavorite("notes/일기.md")).toEqual({ ok: false, reason: "not-book-note" });
		expect(await armarium.toggleFavorite("armarium/없는 책.md")).toEqual({ ok: false, reason: "not-book-note" });
		expect(vault.note("notes/일기.md")?.frontmatter).toEqual({});
	});
});

describe("즐겨찾기 선반", () => {
	it.each(["status", "category", "tag"] as const)(
		"%s 기준에서 즐겨찾기한 책을 맨 위 선반에 제목 가나다순으로 한 번씩만 놓고 원래 선반은 그대로 둔다",
		async (basis) => {
			await addNote("하루", { status: "reading", favorite: true, tags: ["essay", "life"] });
			await addNote("가면", { status: "finished", favorite: true, tags: ["essay"] });
			await addNote("나무", { status: "reading", tags: ["essay"] });
			await addNote("다리", { status: "reading", favorite: "true" });
			const shelves = await armarium.listShelves(basis);

			const [favorites, ...rest] = withFavoriteShelf(shelves);

			expect(favorites.basis).toBe("favorite");
			expect(favorites.books.map((book) => book.title)).toEqual(["가면", "하루"]);
			expect(rest).toEqual(shelves);
		},
	);

	it("즐겨찾기한 책이 없으면 선반을 더하지 않는다", async () => {
		await addNote("나무", { status: "reading" });
		const shelves = await armarium.listShelves();

		expect(withFavoriteShelf(shelves)).toEqual(shelves);
	});
});
