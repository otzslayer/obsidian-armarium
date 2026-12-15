import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// 빌드한 main.js를 Obsidian 없이 불러와 명령 등록과 등록 창 마운트만 확인한다.
// 화면 모양은 시험하지 않는다(스펙 #1: Svelte 화면은 눈으로 확인). jsdom을 쓰는 이유는
// happy-dom이 <option>의 :checked를 지원하지 않아 Svelte의 select 바인딩이 동작하지 않기 때문이다.
const BUNDLE = join(__dirname, "../../main.js");

interface Command {
	id: string;
	name: string;
	callback: () => void;
}

const commands: Command[] = [];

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

const fakeObsidian = {
	Plugin: class {
		addCommand(command: Command) {
			commands.push(command);
		}
	},
	Modal: FakeModal,
	Notice: class {},
	normalizePath: (path: string) => path,
	stringifyYaml: () => "",
	parseYaml: () => ({}),
	getFrontMatterInfo: () => ({ exists: false }),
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

function chooseStatus(select: HTMLSelectElement, value: string): void {
	select.value = value;
	select.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("빌드한 플러그인 번들", () => {
	beforeAll(async () => {
		if (!existsSync(BUNDLE)) throw new Error("main.js가 없습니다. npm run build를 먼저 실행하세요.");
		const Plugin = loadBundle().default;
		await new Plugin({}).onload();
	});

	it("책 직접 등록 명령을 등록한다", () => {
		expect(commands.map(({ id, name }) => ({ id, name }))).toEqual([
			{ id: "register-book-manually", name: "책 직접 등록" },
		]);
	});

	it("등록 창은 읽고 싶음으로 열리고 읽는 중을 고르면 날짜 입력란이 나타난다", async () => {
		commands[0].callback();
		await settle();
		const select = document.querySelector("select");
		if (!select) throw new Error("독서 상태 선택 상자가 없습니다.");

		expect(select.value).toBe("want-to-read");
		expect(dateInputCount()).toBe(0);

		chooseStatus(select, "reading");
		await settle();
		expect(dateInputCount()).toBe(2);

		chooseStatus(select, "want-to-read");
		await settle();
		expect(dateInputCount()).toBe(0);
	});
});
