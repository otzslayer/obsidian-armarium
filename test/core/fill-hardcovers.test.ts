import { beforeEach, describe, expect, it } from "vitest";
import type { Armarium } from "../../src/core/armarium";
import type { SourceBook } from "../../src/core/metadata-source";
import type { Frontmatter } from "../../src/core/vault-port";
import { testArmarium } from "../fakes/armarium";
import { MemorySource } from "../fakes/memory-source";
import { MemoryVault } from "../fakes/memory-vault";

/** 상세 조회로 돌려줄 YES24 책. 양장본 표시 채우기는 binding만 쓰므로 나머지는 최소한만 채운다. */
function yes24Book(sourceId: string, binding?: "hardcover"): SourceBook {
	return {
		source: "yes24",
		sourceId,
		title: sourceId,
		authors: [],
		translators: [],
		publisher: "",
		publishedDate: "",
		binding,
		link: `https://www.yes24.com/product/goods/${sourceId}`,
	};
}

describe("이미 등록한 책의 양장본 표시 채우기", () => {
	let vault: MemoryVault;
	let source: MemorySource;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		source = new MemorySource("yes24", [yes24Book("1", "hardcover"), yes24Book("2")]);
		armarium = testArmarium({ vault, sources: [source] });
	});

	async function addNote(name: string, frontmatter: Frontmatter): Promise<void> {
		await vault.createNote(`armarium/${name}.md`, { title: name, status: "reading", ...frontmatter }, "## 인용\n");
	}

	it("YES24가 양장본이라고 알려 준 책 노트에만 제본을 남기고 다른 속성은 그대로 둔다", async () => {
		await addNote("가", { yes24_id: "1", height: 215 });
		await addNote("나", { yes24_id: "2" });

		const result = await armarium.fillHardcovers();

		expect(result).toEqual({ filled: 1, unmarked: 1, failed: 0 });
		expect(vault.note("armarium/가.md")?.frontmatter).toEqual({
			title: "가",
			status: "reading",
			yes24_id: "1",
			height: 215,
			binding: "hardcover",
		});
		expect(vault.note("armarium/나.md")?.frontmatter).not.toHaveProperty("binding");
		expect(source.detailOptions).toEqual([{ spine: false }, { spine: false }]);
	});

	it("제본이 이미 적혀 있거나 YES24 상품 번호가 없는 책은 조회하지 않는다", async () => {
		await addNote("가", { yes24_id: "1", binding: "paperback" });
		await addNote("나", { isbn: "9788934972464" });

		expect(await armarium.fillHardcovers()).toEqual({ filled: 0, unmarked: 0, failed: 0 });
		expect(source.detailIds).toEqual([]);
		expect(vault.note("armarium/가.md")?.frontmatter.binding).toBe("paperback");
	});

	it("조회에 실패한 책을 세고 나머지 책은 계속 채운다", async () => {
		await addNote("가", { yes24_id: "9" });
		await addNote("나", { yes24_id: "1" });

		const result = await armarium.fillHardcovers();

		expect(result).toEqual({ filled: 1, unmarked: 0, failed: 1, firstError: "없는 상품: 9" });
		expect(vault.note("armarium/나.md")?.frontmatter.binding).toBe("hardcover");
	});

	it("조회를 기다리는 사이에 사용자가 적은 제본은 덮어쓰지 않는다", async () => {
		await addNote("가", { yes24_id: "1" });
		source.detail = async (sourceId) => {
			await vault.updateFrontmatter("armarium/가.md", (frontmatter) => {
				frontmatter.binding = "paperback";
			});
			return yes24Book(sourceId, "hardcover");
		};

		expect(await armarium.fillHardcovers()).toEqual({ filled: 0, unmarked: 0, failed: 0 });
		expect(vault.note("armarium/가.md")?.frontmatter.binding).toBe("paperback");
	});
});
