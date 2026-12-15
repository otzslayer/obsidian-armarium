import { type App, getFrontMatterInfo, normalizePath, parseYaml, stringifyYaml } from "obsidian";
import type { Frontmatter, NoteFile, VaultPort } from "../core/vault-port";

/** 볼트 포트의 Obsidian 구현. 테스트하지 않으므로 Obsidian API를 그대로 부르는 일만 한다. */
export class ObsidianVault implements VaultPort {
	constructor(private readonly app: App) {}

	async listNotes(folder: string): Promise<NoteFile[]> {
		const target = normalizePath(folder);
		const files = this.app.vault.getMarkdownFiles().filter((file) => file.parent?.path === target);
		// metadataCache는 방금 만든 노트나 앱 시작 직후에 비어 있을 수 있어 ISBN 중복을 놓친다.
		// 그래서 파일 내용을 직접 읽어 frontmatter를 파싱한다.
		return Promise.all(
			files.map(async (file) => {
				const info = getFrontMatterInfo(await this.app.vault.cachedRead(file));
				const frontmatter: unknown = info.exists ? parseYaml(info.frontmatter) : null;
				return {
					path: file.path,
					frontmatter: typeof frontmatter === "object" && frontmatter !== null ? (frontmatter as Frontmatter) : {},
				};
			}),
		);
	}

	async exists(path: string): Promise<boolean> {
		// macOS와 Windows 파일 시스템은 대소문자를 구분하지 않으므로 볼트 색인 대신 어댑터에 묻는다.
		return this.app.vault.adapter.exists(normalizePath(path));
	}

	async createNote(path: string, frontmatter: Frontmatter, body: string): Promise<void> {
		const target = normalizePath(path);
		const folder = target.slice(0, target.lastIndexOf("/"));
		if (folder && !(await this.app.vault.adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		await this.app.vault.create(target, `---\n${stringifyYaml(frontmatter)}---\n\n${body}`);
	}
}
