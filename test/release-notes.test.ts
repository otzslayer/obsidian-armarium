import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { releaseNotes } from "../release-notes.mjs";

const CHANGELOG = `# Changelog

머리말

## [Unreleased]

## [1.1.0] - 2027-01-02

### 추가

- 새 기능

## [1.0.0] - 2026-12-18

### 수정

- [링크](https://example.com)가 있는 항목

[1.1.0]: https://example.com/1.1.0
[1.0.0]: https://example.com/1.0.0
`;

describe("릴리스 본문", () => {
	it("그 버전의 절만 제목 없이 꺼낸다", () => {
		expect(releaseNotes(CHANGELOG, "1.1.0")).toBe("### 추가\n\n- 새 기능");
	});

	it("마지막 버전에서 파일 끝의 링크 정의를 뺀다", () => {
		expect(releaseNotes(CHANGELOG, "1.0.0")).toBe("### 수정\n\n- [링크](https://example.com)가 있는 항목");
	});

	it.each(["1.0", "1x0.0", "2.0.0", "Unreleased"])("절이 없거나 비어 있으면 오류를 던진다: %s", (version) => {
		expect(() => releaseNotes(CHANGELOG, version)).toThrow(version);
	});

	it("지금 버전의 Changelog가 있다", () => {
		const read = (name: string) => readFileSync(join(__dirname, "..", name), "utf8");
		const { version } = JSON.parse(read("manifest.json")) as { version: string };

		expect(releaseNotes(read("CHANGELOG.md"), version)).not.toBe("");
	});
});
