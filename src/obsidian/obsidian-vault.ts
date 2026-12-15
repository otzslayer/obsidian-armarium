import { type App, getAllTags, getFrontMatterInfo, normalizePath, parseYaml, stringifyYaml } from "obsidian";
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
				const content = await this.app.vault.cachedRead(file);
				const info = getFrontMatterInfo(content);
				let frontmatter: unknown = null;
				try {
					frontmatter = info.exists ? parseYaml(info.frontmatter) : null;
				} catch (error) {
					// 깨진 노트 하나 때문에 모든 등록이 막히지 않도록 그 노트만 건너뛴다.
					console.warn(`Armarium: frontmatter를 읽지 못함: ${file.path}`, error);
				}
				return {
					path: file.path,
					frontmatter: typeof frontmatter === "object" && frontmatter !== null ? (frontmatter as Frontmatter) : {},
					body: content.slice(info.contentStart),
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

	async updateFrontmatter(path: string, update: (frontmatter: Frontmatter) => void): Promise<void> {
		const file = this.app.vault.getFileByPath(normalizePath(path));
		if (!file) throw new Error(`책 노트를 찾지 못했습니다: ${path}`);
		await this.app.fileManager.processFrontMatter(file, update);
	}

	async updateBody(path: string, update: (body: string) => string): Promise<void> {
		const file = this.app.vault.getFileByPath(normalizePath(path));
		if (!file) throw new Error(`책 노트를 찾지 못했습니다: ${path}`);
		await this.app.vault.process(file, (content) => {
			const { contentStart } = getFrontMatterInfo(content);
			return content.slice(0, contentStart) + update(content.slice(contentStart));
		});
	}

	async listTags(): Promise<string[]> {
		const tags = new Set<string>();
		for (const file of this.app.vault.getMarkdownFiles()) {
			const cache = this.app.metadataCache.getFileCache(file);
			for (const tag of (cache && getAllTags(cache)) ?? []) tags.add(tag.replace(/^#/, ""));
		}
		return [...tags].sort();
	}

	async trashNote(path: string): Promise<void> {
		const file = this.app.vault.getFileByPath(normalizePath(path));
		if (!file) throw new Error(`책 노트를 찾지 못했습니다: ${path}`);
		// 사용자가 설정한 삭제 방식(시스템 휴지통, 볼트의 .trash 폴더)을 따른다.
		if (!(await this.app.fileManager.trashFile(file)))
			throw new Error(`책 노트를 휴지통으로 보내지 못했습니다: ${path}`);
	}
}
