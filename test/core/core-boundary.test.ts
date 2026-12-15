import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// 핵심 모듈은 포트로만 바깥과 연결된다(스펙 #1 구조). Obsidian, Svelte, 화면 코드를 import하면
// 메모리 가짜 구현만으로 시험할 수 없게 되므로 import 경로를 직접 검사한다.
const CORE_DIR = join(__dirname, "../../src/core");
const FORBIDDEN = [/^obsidian$/, /^svelte(\/|$)/, /\/obsidian\//, /\/ui\//, /\.svelte$/];

function importsOf(source: string): string[] {
	return [...source.matchAll(/(?:import|export)[^"']*?from\s*["']([^"']+)["']|import\s*\(?\s*["']([^"']+)["']/g)].map(
		(m) => m[1] ?? m[2],
	);
}

describe("핵심 모듈 경계", () => {
	const files = readdirSync(CORE_DIR, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"));

	it("검사할 핵심 모듈 파일이 있다", () => {
		expect(files.length).toBeGreaterThan(0);
	});

	it.each(files)("%s는 Obsidian, Svelte, 화면 코드를 import하지 않는다", (file) => {
		const imports = importsOf(readFileSync(join(CORE_DIR, file), "utf8"));
		const violations = imports.filter((path) => FORBIDDEN.some((pattern) => pattern.test(path)));
		expect(violations).toEqual([]);
	});
});
