export type Frontmatter = Record<string, unknown>;

export interface NoteFile {
	path: string;
	frontmatter: Frontmatter;
}

/**
 * 핵심 모듈이 볼트에 접근하는 유일한 통로.
 * 구현은 frontmatter를 직접 직렬화하므로 핵심 모듈은 YAML 형식을 모른다.
 */
export interface VaultPort {
	/** 폴더 바로 아래에 있는 노트만 돌려준다. 하위 폴더는 보지 않는다. */
	listNotes(folder: string): Promise<NoteFile[]>;
	exists(path: string): Promise<boolean>;
	createNote(path: string, frontmatter: Frontmatter, body: string): Promise<void>;
	/** 노트의 속성 가운데 changes에 있는 키만 바꾼다. 다른 속성과 본문은 그대로 둔다. */
	updateFrontmatter(path: string, changes: Frontmatter): Promise<void>;
	/** 볼트 전체에서 쓰는 태그. 앞의 #은 떼고 돌려준다. */
	listTags(): Promise<string[]>;
}
