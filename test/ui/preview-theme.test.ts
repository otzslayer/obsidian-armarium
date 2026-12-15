import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// preview/index.html은 미리보기가 그리는 컴포넌트가 쓰는 Obsidian 테마 변수만 흉내 낸다. 변수가 빠지면
// 미리보기는 오류 없이 그 색이나 간격만 비워 그리므로 스크린숏으로는 빠진 줄 알기 어렵다(#9의 진행 막대).
const PREVIEW_DIR = join(__dirname, "../../preview");

/** 파일이 가져오는 .svelte 파일의 절대 경로. */
function svelteImports(path: string): string[] {
	const text = readFileSync(path, "utf8");
	return [...text.matchAll(/from\s+"([^"]+\.svelte)"/g)].map((match) => resolve(dirname(path), match[1]));
}

/** 미리보기 진입점에서 따라간 컴포넌트 파일. 미리보기가 그리지 않는 등록 창 같은 컴포넌트는 빠진다. */
function previewComponents(): string[] {
	const found = new Set<string>();
	const queue = svelteImports(join(PREVIEW_DIR, "main.ts"));
	for (let path = queue.shift(); path; path = queue.shift()) {
		if (found.has(path)) continue;
		found.add(path);
		queue.push(...svelteImports(path));
	}
	return [...found];
}

/** `--name:` 꼴로 값을 정하는 변수 이름. CSS 선언과 인라인 style 문자열을 모두 잡는다. */
function definedVariables(text: string): string[] {
	return [...text.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]);
}

function usedVariables(text: string): string[] {
	return [...text.matchAll(/var\(\s*(--[a-z0-9-]+)/g)].map((match) => match[1]);
}

describe("미리보기 테마 변수", () => {
	it("미리보기가 그리는 컴포넌트를 찾는다", () => {
		expect(previewComponents().map((path) => path.slice(path.lastIndexOf("/") + 1))).toContain("Bookshelf.svelte");
	});

	it("미리보기가 그리는 컴포넌트의 CSS 변수는 컴포넌트가 직접 정하거나 preview/index.html이 흉내 낸다", () => {
		const components = previewComponents().map((path) => readFileSync(path, "utf8"));
		const defined = new Set([
			...definedVariables(readFileSync(join(PREVIEW_DIR, "index.html"), "utf8")),
			...components.flatMap(definedVariables),
		]);

		const missing = [...new Set(components.flatMap(usedVariables))].filter((name) => !defined.has(name));

		expect(missing).toEqual([]);
	});
});
