import type { Frontmatter, NoteFile, VaultPort } from "../../src/core/vault-port";

interface StoredNote {
	frontmatter: Frontmatter;
	body: string;
}

/** 볼트 포트의 메모리 가짜 구현. 테스트는 이 객체로 볼트에 남은 노트를 확인한다. */
export class MemoryVault implements VaultPort {
	private readonly notes = new Map<string, StoredNote>();

	async listNotes(folder: string): Promise<NoteFile[]> {
		const prefix = `${folder}/`;
		return [...this.notes.entries()]
			.filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes("/"))
			.map(([path, note]) => ({ path, frontmatter: note.frontmatter, body: note.body }));
	}

	async exists(path: string): Promise<boolean> {
		return this.notes.has(path);
	}

	async createNote(path: string, frontmatter: Frontmatter, body: string): Promise<void> {
		if (this.notes.has(path)) throw new Error(`이미 있는 파일: ${path}`);
		this.notes.set(path, { frontmatter: structuredClone(frontmatter), body });
	}

	async updateFrontmatter(path: string, update: (frontmatter: Frontmatter) => void): Promise<void> {
		const note = this.notes.get(path);
		if (!note) throw new Error(`없는 파일: ${path}`);
		update(note.frontmatter);
	}

	async updateBody(path: string, update: (body: string) => string): Promise<void> {
		const note = this.notes.get(path);
		if (!note) throw new Error(`없는 파일: ${path}`);
		note.body = update(note.body);
	}

	/** 책 노트 밖에서 쓰는 태그. 볼트의 다른 노트 본문에 있는 태그를 흉내 낸다. */
	readonly otherTags: string[] = [];

	async listTags(): Promise<string[]> {
		const tags = [...this.notes.values()].flatMap((note) => {
			const value = note.frontmatter.tags;
			return Array.isArray(value) ? value.map(String) : typeof value === "string" ? [value] : [];
		});
		return [...new Set([...tags, ...this.otherTags])];
	}

	/** trashNote로 지운 노트의 경로. 지운 차례대로 쌓인다. */
	readonly trashed: string[] = [];

	async trashNote(path: string): Promise<void> {
		if (!this.notes.delete(path)) throw new Error(`없는 파일: ${path}`);
		this.trashed.push(path);
	}

	note(path: string): StoredNote | undefined {
		return this.notes.get(path);
	}

	paths(): string[] {
		return [...this.notes.keys()];
	}
}
