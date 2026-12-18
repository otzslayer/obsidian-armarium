// CHANGELOG.md에서 한 버전의 절을 꺼내 GitHub 릴리스 본문으로 출력한다. CI가 태그를 받으면 부른다.
// 사용법: node release-notes.mjs 1.0.0
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * 버전 제목과 파일 끝의 링크 정의를 뺀 본문을 돌려준다. 본문 없는 릴리스가 나가지 않도록 절이 없거나 비어 있으면 오류를 던진다.
 * @param {string} changelog
 * @param {string} version
 * @returns {string}
 */
export function releaseNotes(changelog, version) {
	const section = changelog.split(/^## /m).find((part) => part.startsWith(`[${version}]`));
	const notes = (section ?? "")
		.split("\n")
		.slice(1)
		.filter((line) => !/^\[[^\]]+\]: /.test(line))
		.join("\n")
		.trim();
	if (!notes) throw new Error(`CHANGELOG.md에 ${version} 버전의 내용이 없습니다.`);
	return notes;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const changelog = readFileSync(new URL("CHANGELOG.md", import.meta.url), "utf8");
	console.log(releaseNotes(changelog, process.argv[2] ?? ""));
}
