import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "../../src/core/categories";
import type { SourceBook } from "../../src/core/metadata-source";
import { MemoryClaude } from "../fakes/memory-claude";
import { MemorySource } from "../fakes/memory-source";
import { testArmarium } from "../fakes/armarium";
import { MemoryVault } from "../fakes/memory-vault";

const CATEGORIES = ["인문", "IT 모바일", "소설/시/희곡"];

const SAPIENS: SourceBook = {
	source: "yes24",
	sourceId: "23030284",
	title: "사피엔스",
	authors: ["유발 하라리"],
	translators: ["조현욱"],
	publisher: "김영사",
	publishedDate: "2015-11-23",
	isbn: "9788934972464",
	description: "인류의 역사",
	toc: "1. 별로 중요치 않은 동물",
	language: "ko",
	category: "인문",
	link: "https://www.yes24.com/product/goods/23030284",
};

const CLEAN_ARCHITECTURE: SourceBook = {
	source: "yes24",
	sourceId: "120413897",
	title: "Get Your Hands Dirty on Clean Architecture",
	authors: ["Hombergs, Tom"],
	translators: [],
	publisher: "Packt",
	publishedDate: "2023-07-14",
	description: "Hexagonal architecture in practice",
	toc: "1. What's wrong with layers?",
	language: "en",
	link: "https://www.yes24.com/product/goods/120413897",
};

function setup(answer: { category?: string; tags?: string[] } = {}) {
	const vault = new MemoryVault();
	const claude = new MemoryClaude(answer);
	const armarium = testArmarium({
		vault,
		sources: [new MemorySource("yes24", [SAPIENS, CLEAN_ARCHITECTURE])],
		claude,
		categories: () => CATEGORIES,
	});
	return { vault, claude, armarium };
}

const CLEAN_ARCHITECTURE_PATH = "armarium/Get Your Hands Dirty on Clean Architecture.md";

describe("등록할 때 카테고리와 태그 붙이기", () => {
	it("원서는 Claude가 카테고리 목록에서 고른 카테고리와 만든 태그를 남긴다", async () => {
		const { vault, armarium } = setup({ category: "IT 모바일", tags: ["software-architecture", "clean-code"] });

		const result = await armarium.registerFromSource(CLEAN_ARCHITECTURE, { status: "want-to-read" });

		expect(result).toEqual({ ok: true, path: CLEAN_ARCHITECTURE_PATH });
		expect(vault.note(CLEAN_ARCHITECTURE_PATH)?.frontmatter).toMatchObject({
			category: "IT 모바일",
			tags: ["software-architecture", "clean-code"],
		});
	});

	it("국내도서는 YES24 카테고리를 그대로 쓰고 Claude에게 카테고리를 묻지 않는다", async () => {
		const { vault, claude, armarium } = setup({ category: "IT 모바일", tags: ["history"] });

		await armarium.registerFromSource(SAPIENS, { status: "want-to-read" });

		expect(claude.categoryRequests).toEqual([]);
		expect(vault.note("armarium/사피엔스.md")?.frontmatter).toMatchObject({ category: "인문", tags: ["history"] });
	});

	it("Claude에 제목, 저자, 카테고리, 소개글, 목차와 볼트의 기존 태그를 넘긴다", async () => {
		const { vault, claude, armarium } = setup({ category: "IT 모바일" });
		vault.otherTags.push("software-architecture", "productivity");

		await armarium.registerFromSource(CLEAN_ARCHITECTURE, { status: "want-to-read" });

		const book = {
			title: "Get Your Hands Dirty on Clean Architecture",
			authors: ["Hombergs, Tom"],
			description: "Hexagonal architecture in practice",
			toc: "1. What's wrong with layers?",
		};
		expect(claude.categoryRequests).toEqual([{ book, categories: CATEGORIES }]);
		expect(claude.tagRequests).toEqual([
			{ book: { ...book, category: "IT 모바일" }, existingTags: ["software-architecture", "productivity"] },
		]);
	});

	it("직접 등록한 책도 Claude가 카테고리와 태그를 붙인다", async () => {
		const { vault, armarium } = setup({ category: "소설/시/희곡", tags: ["korean-literature"] });

		await armarium.registerBook({
			title: "소년이 온다",
			authors: ["한강"],
			publisher: "",
			publishedDate: "",
			status: "finished",
		});

		expect(vault.note("armarium/소년이 온다.md")?.frontmatter).toMatchObject({
			category: "소설/시/희곡",
			tags: ["korean-literature"],
		});
	});

	it("카테고리 목록에 없는 카테고리는 남기지 않는다", async () => {
		const { vault, armarium } = setup({ category: "컴퓨터외서" });

		await armarium.registerFromSource(CLEAN_ARCHITECTURE, { status: "want-to-read" });

		expect(vault.note(CLEAN_ARCHITECTURE_PATH)?.frontmatter).not.toHaveProperty("category");
	});

	it("태그는 # 없는 영어 kebab-case만 중복 없이 10개까지 남긴다", async () => {
		const { vault, armarium } = setup({
			tags: [
				"#Software-Architecture",
				" clean-code ",
				"clean-code",
				"hexagonal architecture",
				"아키텍처",
				"ddd",
				"java",
				"spring",
				"testing",
				"refactoring",
				"design-patterns",
				"oop",
				"microservices",
				"extra-one",
			],
		});

		await armarium.registerFromSource(CLEAN_ARCHITECTURE, { status: "want-to-read" });

		expect(vault.note(CLEAN_ARCHITECTURE_PATH)?.frontmatter.tags).toEqual([
			"software-architecture",
			"clean-code",
			"ddd",
			"java",
			"spring",
			"testing",
			"refactoring",
			"design-patterns",
			"oop",
			"microservices",
		]);
	});

	it.each([
		[
			[" 인문 ", "인문", "", "IT 모바일"],
			["인문", "IT 모바일"],
		],
		[[], DEFAULT_CATEGORIES],
	])("카테고리 목록의 공백과 중복을 정리하고 비어 있으면 기본 목록을 쓴다: %j", async (categories, expected) => {
		const vault = new MemoryVault();
		const claude = new MemoryClaude({ category: "IT 모바일" });
		const armarium = testArmarium({
			vault,
			sources: [new MemorySource("yes24", [CLEAN_ARCHITECTURE])],
			claude,
			categories: () => categories,
		});

		await armarium.registerFromSource(CLEAN_ARCHITECTURE, { status: "want-to-read" });

		expect(claude.categoryRequests.map((r) => r.categories)).toEqual([expected]);
		expect(vault.note(CLEAN_ARCHITECTURE_PATH)?.frontmatter.category).toBe("IT 모바일");
	});

	it("Claude 호출이 실패하면 카테고리와 태그 없이 책 노트를 만들고 실패 사유를 돌려준다", async () => {
		const { vault, claude, armarium } = setup({ category: "IT 모바일", tags: ["clean-code"] });
		claude.failWith(new Error("Claude 호출 실패 (401): invalid x-api-key"));

		const result = await armarium.registerFromSource(CLEAN_ARCHITECTURE, { status: "want-to-read" });

		expect(result).toEqual({
			ok: true,
			path: CLEAN_ARCHITECTURE_PATH,
			categoryAndTagsError: "Claude 호출 실패 (401): invalid x-api-key",
		});
		const fm = vault.note(CLEAN_ARCHITECTURE_PATH)?.frontmatter;
		expect(fm).not.toHaveProperty("category");
		expect(fm).not.toHaveProperty("tags");
	});

	it("Claude 호출이 실패해도 국내도서의 YES24 카테고리는 남긴다", async () => {
		const { vault, claude, armarium } = setup();
		claude.failWith(new Error("네트워크 오류"));

		await armarium.registerFromSource(SAPIENS, { status: "want-to-read" });

		expect(vault.note("armarium/사피엔스.md")?.frontmatter.category).toBe("인문");
	});

	it("Claude 키가 없으면 Claude를 부르지 않고 실패 사유 없이 등록한다", async () => {
		const { vault, claude, armarium } = setup({ category: "IT 모바일", tags: ["clean-code"] });
		claude.hasKey = false;

		const foreign = await armarium.registerFromSource(CLEAN_ARCHITECTURE, { status: "want-to-read" });
		await armarium.registerFromSource(SAPIENS, { status: "want-to-read" });

		expect(foreign).toEqual({ ok: true, path: CLEAN_ARCHITECTURE_PATH });
		expect(claude.categoryRequests).toEqual([]);
		expect(claude.tagRequests).toEqual([]);
		expect(vault.note(CLEAN_ARCHITECTURE_PATH)?.frontmatter).not.toHaveProperty("category");
		expect(vault.note(CLEAN_ARCHITECTURE_PATH)?.frontmatter).not.toHaveProperty("tags");
		expect(vault.note("armarium/사피엔스.md")?.frontmatter).toMatchObject({ category: "인문" });
	});

	it("이미 등록한 ISBN이면 Claude를 부르지 않는다", async () => {
		const { claude, armarium } = setup();
		await armarium.registerFromSource(SAPIENS, { status: "want-to-read" });
		const calls = claude.tagRequests.length;

		await armarium.registerFromSource(SAPIENS, { status: "want-to-read" });

		expect(claude.tagRequests).toHaveLength(calls);
	});
});

describe("카테고리와 태그 다시 만들기", () => {
	const PATH = "armarium/Get Your Hands Dirty on Clean Architecture.md";
	const NOTE = {
		title: "Get Your Hands Dirty on Clean Architecture",
		author: ["Hombergs, Tom"],
		description: "Hexagonal architecture in practice",
		toc: "1. What's wrong with layers?",
		review: "레이어드 아키텍처의 문제를 잘 짚었다.",
		status: "finished",
	};

	async function setupNote(frontmatter: Record<string, unknown>, answer: { category?: string; tags?: string[] }) {
		const context = setup(answer);
		await context.vault.createNote(PATH, { ...NOTE, ...frontmatter }, "## 인용\n\n> [!quote] p. 14\n> 인용문\n");
		return context;
	}

	it("카테고리가 빈 책에는 Claude가 고른 카테고리를 채우고 태그를 더한다", async () => {
		const { vault, armarium } = await setupNote({}, { category: "IT 모바일", tags: ["clean-code"] });

		const result = await armarium.regenerateCategoryAndTags(PATH);

		expect(result).toEqual({ ok: true, category: "IT 모바일", addedTags: ["clean-code"] });
		expect(vault.note(PATH)?.frontmatter).toMatchObject({ category: "IT 모바일", tags: ["clean-code"] });
	});

	it("리뷰와 인용문은 Claude에 넘기지 않는다", async () => {
		const { claude, armarium } = await setupNote({}, { category: "IT 모바일" });

		await armarium.regenerateCategoryAndTags(PATH);

		const book = {
			title: "Get Your Hands Dirty on Clean Architecture",
			authors: ["Hombergs, Tom"],
			description: "Hexagonal architecture in practice",
			toc: "1. What's wrong with layers?",
		};
		expect(claude.categoryRequests.map((r) => r.book)).toEqual([book]);
		expect(claude.tagRequests.map((r) => r.book)).toEqual([{ ...book, category: "IT 모바일" }]);
	});

	it("이미 있는 카테고리는 바꾸지 않고 Claude에게 카테고리를 묻지 않는다", async () => {
		const { vault, claude, armarium } = await setupNote({ category: "인문" }, { category: "IT 모바일" });

		const result = await armarium.regenerateCategoryAndTags(PATH);

		expect(result).toEqual({ ok: true, category: "인문", addedTags: [] });
		expect(claude.categoryRequests).toEqual([]);
		expect(vault.note(PATH)?.frontmatter.category).toBe("인문");
	});

	it("직접 붙인 태그는 지우지 않고 새 태그만 뒤에 더한다", async () => {
		const { vault, armarium } = await setupNote(
			{ category: "IT 모바일", tags: ["to-reread", "clean-code"] },
			{ tags: ["clean-code", "hexagonal-architecture"] },
		);

		const result = await armarium.regenerateCategoryAndTags(PATH);

		expect(result).toEqual({ ok: true, category: "IT 모바일", addedTags: ["hexagonal-architecture"] });
		expect(vault.note(PATH)?.frontmatter.tags).toEqual(["to-reread", "clean-code", "hexagonal-architecture"]);
	});

	it("Claude 응답을 기다리는 사이에 직접 고친 태그와 카테고리를 지우지 않는다", async () => {
		const { vault, claude, armarium } = await setupNote(
			{ tags: ["to-reread"] },
			{ category: "IT 모바일", tags: ["clean-code"] },
		);
		claude.onTagging(() =>
			vault.updateFrontmatter(PATH, (fm) => {
				fm.category = "인문";
				fm.tags = ["to-reread", "favorite"];
			}),
		);

		const result = await armarium.regenerateCategoryAndTags(PATH);

		expect(vault.note(PATH)?.frontmatter).toMatchObject({
			category: "인문",
			tags: ["to-reread", "favorite", "clean-code"],
		});
		expect(result).toEqual({ ok: true, category: "인문", addedTags: ["clean-code"] });
	});

	it("글자 하나로 적은 태그 속성도 지우지 않는다", async () => {
		const { vault, armarium } = await setupNote({ category: "IT 모바일", tags: "to-reread" }, { tags: ["clean-code"] });

		await armarium.regenerateCategoryAndTags(PATH);

		expect(vault.note(PATH)?.frontmatter.tags).toEqual(["to-reread", "clean-code"]);
	});

	it("본문은 바꾸지 않는다", async () => {
		const { vault, armarium } = await setupNote({}, { category: "IT 모바일", tags: ["clean-code"] });

		await armarium.regenerateCategoryAndTags(PATH);

		expect(vault.note(PATH)?.body).toBe("## 인용\n\n> [!quote] p. 14\n> 인용문\n");
	});

	it("Claude 호출이 실패하면 오류를 알리고 책 노트를 바꾸지 않는다", async () => {
		const { vault, claude, armarium } = await setupNote({ tags: ["to-reread"] }, { category: "IT 모바일" });
		claude.failWith(new Error("Claude 호출 한도를 넘었습니다."));

		await expect(armarium.regenerateCategoryAndTags(PATH)).rejects.toThrow("Claude 호출 한도");
		expect(vault.note(PATH)?.frontmatter).toEqual({ ...NOTE, tags: ["to-reread"] });
	});

	it("책 노트가 아니면 Claude를 부르지 않는다", async () => {
		const { vault, claude, armarium } = setup();
		await vault.createNote("notes/일기.md", { title: "일기" }, "");

		expect(await armarium.regenerateCategoryAndTags("notes/일기.md")).toEqual({ ok: false, reason: "not-book-note" });
		expect(await armarium.regenerateCategoryAndTags("armarium/없는 책.md")).toEqual({
			ok: false,
			reason: "not-book-note",
		});
		expect(claude.tagRequests).toEqual([]);
	});
});
