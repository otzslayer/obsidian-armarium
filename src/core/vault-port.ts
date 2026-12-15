export type Frontmatter = Record<string, unknown>;

export interface NoteFile {
	path: string;
	frontmatter: Frontmatter;
	/** frontmatter를 뺀 본문. */
	body: string;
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
	/**
	 * 노트의 지금 속성을 update에 넘겨 그 자리에서 고친 대로 저장한다. 본문은 그대로 둔다.
	 * 읽은 뒤 오래 기다렸다가 쓰는 동안 사용자가 고친 속성을 덮어쓰지 않도록 읽기와 쓰기를 한 번에 한다.
	 */
	updateFrontmatter(path: string, update: (frontmatter: Frontmatter) => void): Promise<void>;
	/** 노트의 지금 본문을 update에 넘겨 돌려받은 본문으로 저장한다. frontmatter는 그대로 둔다. */
	updateBody(path: string, update: (body: string) => string): Promise<void>;
	/** 볼트 전체에서 쓰는 태그. 앞의 #은 떼고 돌려준다. */
	listTags(): Promise<string[]>;
	/** 노트를 Obsidian의 "삭제한 파일" 설정에 따라 지운다. 노트가 없으면 던진다. */
	trashNote(path: string): Promise<void>;
}
