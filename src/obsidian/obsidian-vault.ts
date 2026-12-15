import { type App, normalizePath, stringifyYaml } from "obsidian";
import type { Frontmatter, NoteFile, VaultPort } from "../core/vault-port";

/** 볼트 포트의 Obsidian 구현. 테스트하지 않으므로 Obsidian API를 그대로 부르는 일만 한다. */
export class ObsidianVault implements VaultPort {
	constructor(private readonly app: App) {}

	async listNotes(folder: string): Promise<NoteFile[]> {
		const target = normalizePath(folder);
		return this.app.vault
			.getMarkdownFiles()
			.filter((file) => file.parent?.path === target)
			.map((file) => ({
				path: file.path,
				frontmatter: this.app.metadataCache.getFileCache(file)?.frontmatter ?? {},
			}));
	}

	async exists(path: string): Promise<boolean> {
		return this.app.vault.getAbstractFileByPath(normalizePath(path)) !== null;
	}

	async createNote(path: string, frontmatter: Frontmatter, body: string): Promise<void> {
		const target = normalizePath(path);
		const folder = target.slice(0, target.lastIndexOf("/"));
		if (folder && !this.app.vault.getAbstractFileByPath(folder)) {
			await this.app.vault.createFolder(folder);
		}
		await this.app.vault.create(target, `---\n${stringifyYaml(frontmatter)}---\n\n${body}`);
	}
}
