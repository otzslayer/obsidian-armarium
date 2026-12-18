import { beforeEach, describe, expect, it } from "vitest";
import type { Armarium } from "../../src/core/armarium";
import type { SourceBook } from "../../src/core/metadata-source";
import type { Frontmatter } from "../../src/core/vault-port";
import { testArmarium } from "../fakes/armarium";
import { MemorySource } from "../fakes/memory-source";
import { MemoryVault } from "../fakes/memory-vault";

/** 상세 조회로 돌려줄 YES24 책. 높이 채우기는 height만 쓰므로 나머지는 최소한만 채운다. */
function yes24Book(sourceId: string, height?: number): SourceBook {
	return {
		source: "yes24",
		sourceId,
		title: sourceId,
		authors: [],
		translators: [],
		publisher: "",
		publishedDate: "",
		height,
		link: `https://www.yes24.com/product/goods/${sourceId}`,
	};
}

describe("이미 등록한 책의 책 높이 채우기", () => {
	let vault: MemoryVault;
	let source: MemorySource;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		source = new MemorySource("yes24", [yes24Book("1", 215), yes24Book("2", 244), yes24Book("3")]);
		armarium = testArmarium({ vault, sources: [source] });
	});

	async function addNote(name: string, frontmatter: Frontmatter): Promise<void> {
		await vault.createNote(`armarium/${name}.md`, { title: name, status: "reading", ...frontmatter }, "## 인용\n");
	}

	it("YES24 상품 번호가 있고 책 높이가 없는 책 노트에 YES24의 책 높이를 채운다", async () => {
		await addNote("가", { yes24_id: "1", thickness: 35 });

		const result = await armarium.fillBookHeights();

		expect(result).toEqual({ filled: 1, noHeight: 0, failed: 0 });
		expect(vault.note("armarium/가.md")?.frontmatter).toEqual({
			title: "가",
			status: "reading",
			yes24_id: "1",
			thickness: 35,
			height: 215,
		});
	});

	it("책 높이만 쓰므로 책등 이미지와 제본을 확인하지 않게 상세 조회한다", async () => {
		await addNote("가", { yes24_id: "1" });

		await armarium.fillBookHeights();

		expect(source.detailOptions).toEqual([{ spine: false, binding: false }]);
	});

	it("책 높이가 이미 있거나 YES24 상품 번호가 없는 책은 조회하지 않고 그대로 둔다", async () => {
		await addNote("가", { yes24_id: "1", height: 200 });
		await addNote("나", { isbn: "9788934972464" });

		const result = await armarium.fillBookHeights();

		expect(result).toEqual({ filled: 0, noHeight: 0, failed: 0 });
		expect(source.detailIds).toEqual([]);
		expect(vault.note("armarium/가.md")?.frontmatter.height).toBe(200);
		expect(vault.note("armarium/나.md")?.frontmatter).not.toHaveProperty("height");
	});

	it("0보다 큰 수가 아닌 책 높이는 없는 값으로 보고 다시 채운다", async () => {
		await addNote("가", { yes24_id: "1", height: 0 });

		await armarium.fillBookHeights();

		expect(vault.note("armarium/가.md")?.frontmatter.height).toBe(215);
	});

	it("YES24도 높이를 모르는 책과 조회에 실패한 책을 세고 나머지 책은 계속 채운다", async () => {
		await addNote("가", { yes24_id: "3" });
		await addNote("나", { yes24_id: "9" });
		await addNote("다", { yes24_id: "2" });

		const result = await armarium.fillBookHeights();

		expect(result).toEqual({ filled: 1, noHeight: 1, failed: 1, firstError: "없는 상품: 9" });
		expect(vault.note("armarium/가.md")?.frontmatter).not.toHaveProperty("height");
		expect(vault.note("armarium/나.md")?.frontmatter).not.toHaveProperty("height");
		expect(vault.note("armarium/다.md")?.frontmatter.height).toBe(244);
	});

	it("조회를 기다리는 사이에 사용자가 적은 책 높이는 덮어쓰지 않는다", async () => {
		await addNote("가", { yes24_id: "1" });
		const slow = new MemorySource("yes24", [yes24Book("1", 215)]);
		slow.detail = async (sourceId) => {
			await vault.updateFrontmatter("armarium/가.md", (frontmatter) => {
				frontmatter.height = 230;
			});
			return yes24Book(sourceId, 215);
		};
		armarium = testArmarium({ vault, sources: [slow] });

		const result = await armarium.fillBookHeights();

		expect(result).toEqual({ filled: 0, noHeight: 0, failed: 0 });
		expect(vault.note("armarium/가.md")?.frontmatter.height).toBe(230);
	});
});
