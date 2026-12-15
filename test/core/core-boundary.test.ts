import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// 핵심 모듈은 포트로만 바깥과 연결된다(스펙 #1 구조). 그래서 src/core 안의 파일만 import한다.
// 패키지나 src/core 밖의 파일을 import하면 그 파일이 Obsidian이나 화면 코드를 끌고 들어와도
// 이 검사로는 보이지 않으므로, 금지 목록 대신 허용할 위치를 정해 import 경로를 직접 검사한다.
const CORE_DIR = join(__dirname, "../../src/core");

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

	it.each(files)("%s는 src/core 안의 파일만 import한다", (file) => {
		const imports = importsOf(readFileSync(join(CORE_DIR, file), "utf8"));
		const violations = imports.filter(
			(path) => !path.startsWith(".") || !resolve(dirname(join(CORE_DIR, file)), path).startsWith(`${CORE_DIR}/`),
		);
		expect(violations).toEqual([]);
	});
});
