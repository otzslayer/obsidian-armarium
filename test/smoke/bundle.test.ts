import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// 빌드한 main.js를 Obsidian 없이 불러와 명령 등록, 등록 창 마운트, 책장 화면 마운트만 확인한다.
// 책장 조작 규칙은 test/ui/bookshelf.test.ts가 확인하고 화면 모양은 눈으로 본다(스펙 #1). jsdom을 쓰는 이유는
// happy-dom이 <option>의 :checked를 지원하지 않아 Svelte의 select 바인딩이 동작하지 않기 때문이다.
const BUNDLE = join(__dirname, "../../main.js");

interface Command {
	id: string;
	name: string;
	callback: () => void;
}

const commands: Command[] = [];
const viewCreators = new Map<string, (leaf: unknown) => FakeItemView>();
const ribbonTitles: string[] = [];
const notices: string[] = [];
const secrets = new Map<string, string>();
let pluginData: unknown = null;

/** 책장 화면이 읽을 가짜 볼트. 파일 내용은 frontmatter를 JSON으로 적은 문자열이다. */
const bookFiles = [
	{
		path: "armarium/소년이 온다.md",
		parent: { path: "armarium" },
		content: '{"title":"소년이 온다","status":"reading"}',
	},
];

const fakeApp = {
	vault: {
		getMarkdownFiles: () => bookFiles,
		cachedRead: async (file: { content: string }) => file.content,
		on: () => ({}),
	},
	workspace: { onLayoutReady: (callback: () => void) => callback() },
	secretStorage: { getSecret: (id: string) => secrets.get(id) ?? null },
};

class FakeModal {
	contentEl: HTMLElement & { empty?: () => void };
	constructor() {
		this.contentEl = document.createElement("div");
		this.contentEl.empty = () => this.contentEl.replaceChildren();
		document.body.appendChild(this.contentEl);
	}
	setTitle(): void {}
	open(): void {
		(this as unknown as { onOpen(): void }).onOpen();
	}
	close(): void {
		(this as unknown as { onClose(): void }).onClose();
	}
}

class FakeItemView {
	app: unknown;
	contentEl = document.createElement("div");
	icon = "";
	constructor(leaf: { app: unknown }) {
		this.app = leaf.app;
		document.body.appendChild(this.contentEl);
	}
	registerEvent(): void {}
}

const fakeObsidian = {
	Plugin: class {
		constructor(public app: unknown) {}
		addCommand(command: Command) {
			commands.push(command);
		}
		registerView(type: string, creator: (leaf: unknown) => FakeItemView) {
			viewCreators.set(type, creator);
		}
		addRibbonIcon(_icon: string, title: string) {
			ribbonTitles.push(title);
		}
		addSettingTab() {}
		async loadData() {
			return pluginData;
		}
		async saveData() {}
	},
	PluginSettingTab: class {},
	Setting: class {},
	SecretComponent: class {},
	requestUrl: async () => {
		throw new Error("스모크 테스트는 네트워크를 쓰지 않습니다.");
	},
	Modal: FakeModal,
	ItemView: FakeItemView,
	Notice: class {
		constructor(message: string) {
			notices.push(message);
		}
	},
	debounce: (fn: () => void) => Object.assign(fn, { cancel() {}, run() {} }),
	normalizePath: (path: string) => path,
	stringifyYaml: () => "",
	parseYaml: (text: string) => JSON.parse(text),
	getFrontMatterInfo: (content: string) => ({ exists: true, frontmatter: content }),
};

/** Obsidian처럼 CommonJS 번들을 함수로 감싸 실행하고 obsidian 모듈만 가짜로 넘긴다. */
function loadBundle(): { default: new (app: unknown) => { onload(): Promise<void> } } {
	const module = { exports: {} as never };
	const require = (name: string) => {
		if (name === "obsidian") return fakeObsidian;
		throw new Error(`번들이 예상하지 못한 모듈을 요구함: ${name}`);
	};
	new Function("module", "exports", "require", readFileSync(BUNDLE, "utf8"))(module, module.exports, require);
	return module.exports;
}

async function settle(): Promise<void> {
	await new Promise((resolve) => setTimeout(resolve, 0));
}

function dateInputCount(): number {
	return document.querySelectorAll('input[type="date"]').length;
}

function runCommand(id: string): void {
	const command = commands.find((c) => c.id === id);
	if (!command) throw new Error(`명령이 없습니다: ${id}`);
	command.callback();
}

function chooseStatus(select: HTMLSelectElement, value: string): void {
	select.value = value;
	select.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("빌드한 플러그인 번들", () => {
	beforeAll(async () => {
		// 책장 화면이 폭을 재는 ResizeObserver는 Obsidian 데스크톱과 모바일 모두 있지만 jsdom에는 없다.
		globalThis.ResizeObserver ??= class {
			observe(): void {}
			unobserve(): void {}
			disconnect(): void {}
		};
		if (!existsSync(BUNDLE)) throw new Error("main.js가 없습니다. npm run build를 먼저 실행하세요.");
		pluginData = { yes24SecretName: "yes24" };
		const Plugin = loadBundle().default;
		await new Plugin(fakeApp).onload();
	});

	it("책 등록, 카테고리와 태그, 책 높이, 양장본, 독서 상태, 현재 쪽수, 즐겨찾기, 책장 열기 명령과 책장 열기 리본 아이콘을 등록한다", () => {
		expect(commands.map(({ id, name }) => ({ id, name }))).toEqual([
			{ id: "search-and-register-book", name: "책 검색해서 등록" },
			{ id: "register-book-manually", name: "책 직접 등록" },
			{ id: "regenerate-category-and-tags", name: "카테고리와 태그 다시 만들기" },
			{ id: "fill-book-heights", name: "책 높이 채우기" },
			{ id: "fill-hardcovers", name: "양장본 표시 채우기" },
			{ id: "mark-purchased", name: "구매함" },
			{ id: "start-reading", name: "읽기 시작" },
			{ id: "mark-finished", name: "다 읽음으로 표시" },
			{ id: "mark-abandoned", name: "중단으로 표시" },
			{ id: "start-rereading", name: "다시 읽기 시작" },
			{ id: "save-current-page", name: "현재 쪽수 저장" },
			{ id: "toggle-favorite", name: "즐겨찾기 추가 또는 해제" },
			{ id: "open-bookshelf", name: "책장 열기" },
		]);
		expect(ribbonTitles).toEqual(["책장 열기"]);
	});

	it("책장 화면은 선반 다섯 개를 그리고 책등에 제목을 보여 준다", async () => {
		const creator = viewCreators.get("armarium-bookshelf");
		if (!creator) throw new Error("책장 화면이 등록되지 않았습니다.");
		const view = creator({ app: fakeApp }) as FakeItemView & { onOpen(): Promise<void>; onClose(): Promise<void> };

		await view.onOpen();
		await settle();

		const labels = [...view.contentEl.querySelectorAll("h3")].map((h) => h.firstChild?.textContent?.trim());
		expect(labels).toEqual(["읽는 중", "구매함", "읽고 싶음", "다 읽음", "중단"]);
		expect(view.contentEl.querySelector(".spine-title")?.textContent).toBe("소년이 온다");
		// 책장의 선반 기준 선택 상자가 다음 테스트의 등록 창 선택 상자보다 먼저 잡히지 않도록 책장을 닫는다.
		await view.onClose();
	});

	it("등록 창은 읽고 싶음으로 열리고 읽는 중을 고르면 날짜 입력란이 나타난다", async () => {
		runCommand("register-book-manually");
		await settle();
		const select = document.querySelector("select");
		if (!select) throw new Error("독서 상태 선택 상자가 없습니다.");

		expect(select.value).toBe("want-to-read");
		expect([...select.options].map((option) => option.text)).toEqual(["읽고 싶음", "구매함", "읽는 중", "다 읽음"]);
		expect(dateInputCount()).toBe(0);

		chooseStatus(select, "reading");
		await settle();
		expect(dateInputCount()).toBe(2);

		chooseStatus(select, "purchased");
		await settle();
		expect(dateInputCount()).toBe(0);
	});

	it("YES24 키가 없으면 검색 창 대신 키가 필요하다는 알림을 띄운다", async () => {
		document.body.replaceChildren();
		secrets.clear();

		runCommand("search-and-register-book");
		await settle();

		expect(notices[notices.length - 1]).toContain("YES24 API 키");
		expect(document.querySelector('input[type="search"]')).toBeNull();
	});

	it.each(["fill-book-heights", "fill-hardcovers"])(
		"YES24 키가 없으면 %s는 키가 필요하다는 알림을 띄운다",
		async (id) => {
			secrets.clear();
			notices.length = 0;

			runCommand(id);
			await settle();

			expect(notices[notices.length - 1]).toContain("YES24 API 키");
		},
	);

	it("YES24 키가 있으면 검색 창을 연다", async () => {
		document.body.replaceChildren();
		secrets.set("yes24", "test-key");

		runCommand("search-and-register-book");
		await settle();

		expect(document.querySelector('input[type="search"]')).not.toBeNull();
	});
});
