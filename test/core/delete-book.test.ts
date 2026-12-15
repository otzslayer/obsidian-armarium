import { beforeEach, describe, expect, it } from "vitest";
import type { Armarium } from "../../src/core/armarium";
import { testArmarium } from "../fakes/armarium";
import { MemoryVault } from "../fakes/memory-vault";

// 상세 패널의 "책 삭제"는 확인을 받은 뒤 이 명령을 부른다(#13). 이미지는 볼트에 없으므로 책 노트만 보낸다(ADR-0003).
describe("책 삭제", () => {
	let vault: MemoryVault;
	let armarium: Armarium;

	beforeEach(async () => {
		vault = new MemoryVault();
		armarium = testArmarium({ vault });
		await vault.createNote("armarium/사피엔스.md", { title: "사피엔스", status: "finished" }, "## 인용\n");
		await vault.createNote("armarium/코스모스.md", { title: "코스모스", status: "reading" }, "## 인용\n");
	});

	async function shelfTitles(): Promise<string[]> {
		return (await armarium.listShelves()).flatMap((shelf) => shelf.books.map((book) => book.title));
	}

	it("책 노트를 휴지통으로 보내 책장에서 뺀다", async () => {
		expect(await armarium.deleteBook("armarium/사피엔스.md")).toEqual({ ok: true });

		expect(vault.trashed).toEqual(["armarium/사피엔스.md"]);
		expect(vault.paths()).toEqual(["armarium/코스모스.md"]);
		expect(await shelfTitles()).toEqual(["코스모스"]);
	});

	it.each([
		["armarium 폴더 밖의 노트", "다른 폴더/사피엔스.md"],
		["armarium 하위 폴더의 노트", "armarium/보관/사피엔스.md"],
		["없는 책 노트", "armarium/없는 책.md"],
	])("%s는 지우지 않는다", async (_, path) => {
		await vault.createNote("다른 폴더/사피엔스.md", { title: "사피엔스" }, "");
		await vault.createNote("armarium/보관/사피엔스.md", { title: "사피엔스" }, "");

		expect(await armarium.deleteBook(path)).toEqual({ ok: false, reason: "not-book-note" });

		expect(vault.trashed).toEqual([]);
		expect(vault.paths()).toHaveLength(4);
	});
});
