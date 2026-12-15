import { beforeEach, describe, expect, it } from "vitest";
import { Armarium, type ManualBookInput } from "../../src/core/armarium";
import { MemoryClaude } from "../fakes/memory-claude";
import { MemorySource } from "../fakes/memory-source";
import { MemoryVault } from "../fakes/memory-vault";

const TODAY = "2026-12-15";

function book(overrides: Partial<ManualBookInput> = {}): ManualBookInput {
	return {
		title: "소년이 온다",
		authors: ["한강"],
		publisher: "창비",
		publishedDate: "2014-05-19",
		pages: 216,
		isbn: "9788936434120",
		status: "want-to-read",
		...overrides,
	};
}

describe("책 직접 등록", () => {
	let vault: MemoryVault;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		armarium = new Armarium({
			vault,
			sources: [new MemorySource("yes24", [])],
			claude: new MemoryClaude(),
			categories: () => [],
			today: () => TODAY,
		});
	});

	it("읽고 싶음 책을 등록하면 armarium 폴더에 제목 이름의 책 노트가 생긴다", async () => {
		const result = await armarium.registerBook(book());

		expect(result).toEqual({ ok: true, path: "armarium/소년이 온다.md" });
		expect(vault.note("armarium/소년이 온다.md")?.frontmatter).toEqual({
			title: "소년이 온다",
			author: ["한강"],
			publisher: "창비",
			published_date: "2014-05-19",
			pages: 216,
			isbn: "9788936434120",
			status: "want-to-read",
			created: "2026-12-15",
		});
	});

	it("책 노트 본문에 인용 절이 생긴다", async () => {
		await armarium.registerBook(book());

		expect(vault.note("armarium/소년이 온다.md")?.body).toBe("## 인용\n");
	});

	it("다 읽음으로 등록하면 입력한 시작일과 종료일이 남는다", async () => {
		await armarium.registerBook(book({ status: "finished", startDate: "2024-10-11", endDate: "2024-10-20" }));

		const fm = vault.note("armarium/소년이 온다.md")?.frontmatter;
		expect(fm?.status).toBe("finished");
		expect(fm?.start_date).toBe("2024-10-11");
		expect(fm?.end_date).toBe("2024-10-20");
	});

	it("읽는 중으로 등록하며 날짜를 비워 두면 날짜 속성 없이 등록된다", async () => {
		await armarium.registerBook(book({ status: "reading", startDate: "", endDate: "" }));

		const fm = vault.note("armarium/소년이 온다.md")?.frontmatter;
		expect(fm?.status).toBe("reading");
		expect(fm).not.toHaveProperty("start_date");
		expect(fm).not.toHaveProperty("end_date");
	});

	it("ISBN과 쪽수를 비워 두면 그 속성 없이 등록된다", async () => {
		await armarium.registerBook(book({ isbn: "  ", pages: undefined }));

		const fm = vault.note("armarium/소년이 온다.md")?.frontmatter;
		expect(fm).not.toHaveProperty("isbn");
		expect(fm).not.toHaveProperty("pages");
	});

	it("저자, 출판사, 출간일을 비워 두면 그 속성 없이 등록된다", async () => {
		await armarium.registerBook(book({ authors: [], publisher: " ", publishedDate: "" }));

		const fm = vault.note("armarium/소년이 온다.md")?.frontmatter;
		expect(fm).not.toHaveProperty("author");
		expect(fm).not.toHaveProperty("publisher");
		expect(fm).not.toHaveProperty("published_date");
	});

	it("ISBN은 하이픈과 공백을 뺀 문자열로 남는다", async () => {
		await armarium.registerBook(book({ isbn: "979-11 6040 000 x" }));

		expect(vault.note("armarium/소년이 온다.md")?.frontmatter.isbn).toBe("979116040000X");
	});

	it("ISBN이 같은 책을 다시 등록하면 막히고 새 책 노트가 생기지 않는다", async () => {
		await armarium.registerBook(book());

		const result = await armarium.registerBook(book({ title: "소년이 온다 리커버", isbn: "978-89-364-3412-0" }));

		expect(result).toEqual({
			ok: false,
			reason: "duplicate-isbn",
			existingPath: "armarium/소년이 온다.md",
		});
		expect(vault.paths()).toEqual(["armarium/소년이 온다.md"]);
	});

	it("숫자로 읽힌 기존 노트의 ISBN과도 중복을 가린다", async () => {
		await vault.createNote("armarium/채식주의자.md", { title: "채식주의자", isbn: 9788936433598 }, "");

		const result = await armarium.registerBook(book({ title: "채식주의자", isbn: "9788936433598" }));

		expect(result.ok).toBe(false);
	});

	it("ISBN이 없는 책은 중복 검사를 하지 않는다", async () => {
		await armarium.registerBook(book({ isbn: undefined }));

		const result = await armarium.registerBook(book({ isbn: undefined }));

		expect(result.ok).toBe(true);
		expect(vault.paths()).toHaveLength(2);
	});

	it("같은 제목의 책 노트가 있으면 제목 뒤 괄호에 저자를 붙인다", async () => {
		await armarium.registerBook(book({ title: "변신", authors: ["프란츠 카프카"], isbn: undefined }));

		const result = await armarium.registerBook(book({ title: "변신", authors: ["히가시노 게이고"], isbn: undefined }));

		expect(result).toEqual({ ok: true, path: "armarium/변신 (히가시노 게이고).md" });
	});

	it("저자가 여럿이면 괄호 안에 쉼표로 잇는다", async () => {
		await armarium.registerBook(book({ title: "코스모스", isbn: undefined }));

		const result = await armarium.registerBook(
			book({ title: "코스모스", authors: ["칼 세이건", "앤 드루얀"], isbn: undefined }),
		);

		expect(result).toEqual({ ok: true, path: "armarium/코스모스 (칼 세이건, 앤 드루얀).md" });
	});

	it("제목과 저자까지 같은 책 노트가 있으면 뒤에 숫자를 붙인다", async () => {
		await armarium.registerBook(book({ isbn: undefined }));
		await armarium.registerBook(book({ isbn: undefined }));

		const result = await armarium.registerBook(book({ isbn: undefined }));

		expect(result).toEqual({ ok: true, path: "armarium/소년이 온다 (한강) 2.md" });
	});

	it("파일 이름에 쓸 수 없는 문자는 공백으로 바꾸고 title 속성에는 원래 제목을 남긴다", async () => {
		const result = await armarium.registerBook(book({ title: "클린 코드: 애자일/소프트웨어 #1?" }));

		expect(result).toEqual({ ok: true, path: "armarium/클린 코드 애자일 소프트웨어 1.md" });
		expect(vault.note("armarium/클린 코드 애자일 소프트웨어 1.md")?.frontmatter.title).toBe(
			"클린 코드: 애자일/소프트웨어 #1?",
		);
	});

	it.each(["", "   ", "???"])("파일 이름을 만들 수 없는 제목 %j는 막는다", async (title) => {
		const result = await armarium.registerBook(book({ title }));

		expect(result).toEqual({ ok: false, reason: "invalid-title" });
		expect(vault.paths()).toEqual([]);
	});

	it("읽고 싶음으로 등록하면 날짜를 넘겨도 남기지 않는다", async () => {
		await armarium.registerBook(book({ startDate: "2024-10-11", endDate: "2024-10-20" }));

		const fm = vault.note("armarium/소년이 온다.md")?.frontmatter;
		expect(fm).not.toHaveProperty("start_date");
		expect(fm).not.toHaveProperty("end_date");
	});
});
