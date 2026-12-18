import { beforeEach, describe, expect, it } from "vitest";
import { type Armarium, canApplyReadingAction, type ReadingAction } from "../../src/core/armarium";
import type { Frontmatter } from "../../src/core/vault-port";
import { TEST_TODAY, testArmarium } from "../fakes/armarium";
import { MemoryVault } from "../fakes/memory-vault";

const PATH = "armarium/소년이 온다.md";

describe("독서 상태 바꾸기", () => {
	let vault: MemoryVault;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		armarium = testArmarium({ vault });
	});

	async function addBook(frontmatter: Frontmatter): Promise<void> {
		await vault.createNote(PATH, { title: "소년이 온다", ...frontmatter }, "## 인용\n");
	}

	function frontmatter(): Frontmatter | undefined {
		return vault.note(PATH)?.frontmatter;
	}

	it("읽고 싶음인 책을 구매함으로 바꾸면 날짜 없이 독서 상태만 바뀐다", async () => {
		await addBook({ status: "want-to-read", created: "2026-01-01" });

		const result = await armarium.applyReadingAction(PATH, "purchase");

		expect(result).toEqual({ ok: true, status: "purchased" });
		expect(frontmatter()).toEqual({ title: "소년이 온다", status: "purchased", created: "2026-01-01" });
	});

	it("구매함인 책을 읽기 시작하면 읽는 중이 되고 오늘 날짜가 시작일로 들어간다", async () => {
		await addBook({ status: "purchased" });

		await armarium.applyReadingAction(PATH, "start-reading");

		expect(frontmatter()).toEqual({ title: "소년이 온다", status: "reading", start_date: TEST_TODAY });
	});

	it("읽고 싶음인 책을 읽기 시작하면 읽는 중이 되고 오늘 날짜가 시작일로 들어간다", async () => {
		await addBook({ status: "want-to-read", created: "2026-01-01" });

		const result = await armarium.applyReadingAction(PATH, "start-reading");

		expect(result).toEqual({ ok: true, status: "reading" });
		expect(frontmatter()).toEqual({
			title: "소년이 온다",
			status: "reading",
			created: "2026-01-01",
			start_date: TEST_TODAY,
		});
	});

	it.each([
		["finish", "finished"],
		["abandon", "abandoned"],
	] as const)(
		"읽는 중인 책에 %s 명령을 쓰면 %s가 되고 오늘 날짜가 종료일로 들어가며 현재 쪽수는 지운다",
		async (action, status) => {
			await addBook({ status: "reading", start_date: "2026-11-01", current_page: 120, pages: 300 });

			const result = await armarium.applyReadingAction(PATH, action);

			expect(result).toEqual({ ok: true, status });
			expect(frontmatter()).toEqual({
				title: "소년이 온다",
				status,
				start_date: "2026-11-01",
				end_date: TEST_TODAY,
				pages: 300,
			});
		},
	);

	it("읽고 싶음인 책을 바로 다 읽음으로 바꾸면 시작일 없이 종료일만 들어간다", async () => {
		await addBook({ status: "want-to-read" });

		await armarium.applyReadingAction(PATH, "finish");

		expect(frontmatter()).toEqual({ title: "소년이 온다", status: "finished", end_date: TEST_TODAY });
	});

	it("다른 명령은 past_readings를 만들지 않는다", async () => {
		await addBook({ status: "want-to-read" });

		await armarium.applyReadingAction(PATH, "start-reading");
		await armarium.applyReadingAction(PATH, "finish");

		expect(frontmatter()).not.toHaveProperty("past_readings");
	});
});

describe("다시 읽기 시작", () => {
	let vault: MemoryVault;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		armarium = testArmarium({ vault });
	});

	async function addBook(frontmatter: Frontmatter): Promise<void> {
		await vault.createNote(PATH, { title: "소년이 온다", ...frontmatter }, "## 인용\n");
	}

	function frontmatter(): Frontmatter | undefined {
		return vault.note(PATH)?.frontmatter;
	}

	it.each(["finished", "abandoned"])(
		"%s인 책을 다시 읽으면 지난 날짜를 past_readings로 옮기고 오늘부터 새 회차를 시작한다",
		async (status) => {
			await addBook({ status, start_date: "2023-01-01", end_date: "2023-02-10", rating: 4 });

			const result = await armarium.applyReadingAction(PATH, "start-rereading");

			expect(result).toEqual({ ok: true, status: "reading" });
			expect(frontmatter()).toEqual({
				title: "소년이 온다",
				status: "reading",
				start_date: TEST_TODAY,
				past_readings: ["2023-01-01 ~ 2023-02-10"],
				rating: 4,
			});
		},
	);

	it("끝난 책에 남아 있던 현재 쪽수는 새 회차로 넘기지 않는다", async () => {
		await addBook({ status: "finished", end_date: "2023-02-10", current_page: 120 });

		await armarium.applyReadingAction(PATH, "start-rereading");

		expect(frontmatter()).not.toHaveProperty("current_page");
	});

	it("이미 지난 독서 기록이 있으면 뒤에 더한다", async () => {
		await addBook({
			status: "finished",
			start_date: "2024-03-01",
			end_date: "2024-03-20",
			past_readings: ["2023-01-01 ~ 2023-02-10"],
		});

		await armarium.applyReadingAction(PATH, "start-rereading");

		expect(frontmatter()?.past_readings).toEqual(["2023-01-01 ~ 2023-02-10", "2024-03-01 ~ 2024-03-20"]);
	});

	it("YAML이 날짜로 읽은 값도 YYYY-MM-DD로 옮긴다", async () => {
		await addBook({
			status: "finished",
			start_date: new Date("2023-01-01T00:00:00Z"),
			end_date: new Date("2023-02-10T00:00:00Z"),
		});

		await armarium.applyReadingAction(PATH, "start-rereading");

		expect(frontmatter()?.past_readings).toEqual(["2023-01-01 ~ 2023-02-10"]);
	});

	it.each([
		[{ end_date: "2023-02-10" }, "~ 2023-02-10"],
		[{ start_date: "2023-01-01" }, "2023-01-01 ~"],
		[{}, "~"],
	])("비어 있는 날짜는 그쪽만 비워 남긴다 (%o)", async (dates, entry) => {
		await addBook({ status: "finished", ...dates });

		await armarium.applyReadingAction(PATH, "start-rereading");

		expect(frontmatter()?.past_readings).toEqual([entry]);
		expect(frontmatter()).not.toHaveProperty("end_date");
	});
});

describe("독서 상태별로 쓸 수 있는 명령", () => {
	const ACTIONS: ReadingAction[] = ["purchase", "start-reading", "finish", "abandon", "start-rereading"];

	it.each([
		["want-to-read", ["purchase", "start-reading", "finish", "abandon"]],
		["purchased", ["start-reading", "finish", "abandon"]],
		["reading", ["finish", "abandon"]],
		["finished", ["start-rereading"]],
		["abandoned", ["start-rereading"]],
		[undefined, []],
		["paused", []],
		["toString", []],
	])("%s 상태에서는 %o만 쓸 수 있다", (status, allowed) => {
		expect(ACTIONS.filter((action) => canApplyReadingAction(status, action))).toEqual(allowed);
	});

	it("쓸 수 없는 명령은 책 노트를 바꾸지 않고 지금 독서 상태와 함께 거부한다", async () => {
		const vault = new MemoryVault();
		const armarium = testArmarium({ vault });
		const before = { title: "소년이 온다", status: "finished", start_date: "2023-01-01", end_date: "2023-02-10" };
		await vault.createNote(PATH, before, "## 인용\n");

		const result = await armarium.applyReadingAction(PATH, "start-reading");

		expect(result).toEqual({ ok: false, reason: "not-allowed", status: "finished" });
		expect(vault.note(PATH)?.frontmatter).toEqual(before);
	});

	it("독서 상태가 없거나 정해진 값이 아닌 노트는 독서 상태 없이 거부한다", async () => {
		const vault = new MemoryVault();
		const armarium = testArmarium({ vault });
		await vault.createNote(PATH, { title: "소년이 온다", status: "paused" }, "");

		expect(await armarium.applyReadingAction(PATH, "finish")).toEqual({ ok: false, reason: "not-allowed" });
		expect(vault.note(PATH)?.frontmatter).toEqual({ title: "소년이 온다", status: "paused" });
	});

	it("책 노트가 아닌 노트는 거부한다", async () => {
		const vault = new MemoryVault();
		const armarium = testArmarium({ vault });
		await vault.createNote("notes/일기.md", { status: "want-to-read" }, "");

		expect(await armarium.applyReadingAction("notes/일기.md", "start-reading")).toEqual({
			ok: false,
			reason: "not-book-note",
		});
		expect(await armarium.applyReadingAction("armarium/없는 책.md", "start-reading")).toEqual({
			ok: false,
			reason: "not-book-note",
		});
		expect(vault.note("notes/일기.md")?.frontmatter).toEqual({ status: "want-to-read" });
	});
});

describe("현재 쪽수 저장", () => {
	let vault: MemoryVault;
	let armarium: Armarium;

	beforeEach(() => {
		vault = new MemoryVault();
		armarium = testArmarium({ vault });
	});

	it("읽는 중인 책에 현재 쪽수를 저장한다", async () => {
		await vault.createNote(PATH, { title: "소년이 온다", status: "reading", pages: 216, current_page: 10 }, "");

		expect(await armarium.saveCurrentPage(PATH, 120)).toEqual({ ok: true });
		expect(vault.note(PATH)?.frontmatter.current_page).toBe(120);
	});

	it.each(["want-to-read", "purchased", "finished", "abandoned"])("%s인 책에는 저장하지 않는다", async (status) => {
		await vault.createNote(PATH, { title: "소년이 온다", status }, "");

		expect(await armarium.saveCurrentPage(PATH, 120)).toEqual({ ok: false, reason: "not-reading" });
		expect(vault.note(PATH)?.frontmatter).not.toHaveProperty("current_page");
	});

	it.each([0, -3, 12.5, Number.NaN, 217])("양의 정수가 아니거나 쪽수보다 큰 값(%s)은 저장하지 않는다", async (page) => {
		await vault.createNote(PATH, { title: "소년이 온다", status: "reading", pages: 216 }, "");

		expect(await armarium.saveCurrentPage(PATH, page)).toEqual({ ok: false, reason: "invalid-page" });
		expect(vault.note(PATH)?.frontmatter).not.toHaveProperty("current_page");
	});

	it("쪽수를 모르는 책은 양의 정수면 저장한다", async () => {
		await vault.createNote(PATH, { title: "소년이 온다", status: "reading" }, "");

		expect(await armarium.saveCurrentPage(PATH, 999)).toEqual({ ok: true });
	});

	it("책 노트가 아닌 노트는 거부한다", async () => {
		expect(await armarium.saveCurrentPage("armarium/없는 책.md", 10)).toEqual({ ok: false, reason: "not-book-note" });
	});
});
