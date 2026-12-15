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
			.map(([path, note]) => ({ path, frontmatter: note.frontmatter }));
	}

	async exists(path: string): Promise<boolean> {
		return this.notes.has(path);
	}

	async createNote(path: string, frontmatter: Frontmatter, body: string): Promise<void> {
		if (this.notes.has(path)) throw new Error(`이미 있는 파일: ${path}`);
		this.notes.set(path, { frontmatter: structuredClone(frontmatter), body });
	}

	note(path: string): StoredNote | undefined {
		return this.notes.get(path);
	}

	paths(): string[] {
		return [...this.notes.keys()];
	}
}
