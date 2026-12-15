import type { Frontmatter, NoteFile, VaultPort } from "./vault-port";

const BOOK_FOLDER = "armarium";
const QUOTE_SECTION = "## 인용\n";

/** 책장에 놓이는 책 노트인지. 책 노트는 armarium 폴더 바로 아래의 Markdown 파일이다. */
export function isBookNotePath(path: string): boolean {
	return (
		path.startsWith(`${BOOK_FOLDER}/`) && path.endsWith(".md") && !path.slice(BOOK_FOLDER.length + 1).includes("/")
	);
}

export type ReadingStatus = "want-to-read" | "reading" | "finished" | "abandoned";

/** 지금 회차의 시작일과 종료일을 남기는 독서 상태인지. 읽고 싶음은 아직 회차가 없다. */
export function hasReadingDates(status: ReadingStatus): boolean {
	return status !== "want-to-read";
}

export interface ManualBookInput {
	title: string;
	authors: string[];
	publisher: string;
	publishedDate: string;
	pages?: number;
	isbn?: string;
	status: ReadingStatus;
	startDate?: string;
	endDate?: string;
}

export type RegisterResult =
	| { ok: true; path: string }
	| { ok: false; reason: "duplicate-isbn"; existingPath: string }
	| { ok: false; reason: "invalid-title" };

/**
 * 선반마다 최근인 책부터 놓을 때 비교하는 날짜 속성. 키 순서가 책장 첫 선반부터의 순서이고
 * 지금 읽는 책을 가장 먼저 보여 준다. Record라서 독서 상태가 늘면 선반을 빠뜨린 채로 컴파일되지 않는다.
 */
const SHELF_SORT_DATE: Record<ReadingStatus, string> = {
	reading: "start_date",
	"want-to-read": "created",
	finished: "end_date",
	abandoned: "end_date",
};
const SHELF_ORDER = Object.keys(SHELF_SORT_DATE) as ReadingStatus[];

export interface ShelfBook {
	path: string;
	title: string;
}

export interface Shelf {
	status: ReadingStatus;
	books: ShelfBook[];
}

export interface ArmariumDeps {
	vault: VaultPort;
	/** 오늘 날짜를 로컬 기준 YYYY-MM-DD로 돌려준다. */
	today: () => string;
}

/** 하이픈과 공백을 빼고 체크 숫자 x를 대문자로 바꾼다. 비어 있으면 빈 문자열을 돌려준다. */
function normalizeIsbn(isbn: string | undefined): string {
	return (isbn ?? "").replace(/[\s-]/g, "").toUpperCase();
}

/** Obsidian 파일 이름과 링크에서 쓸 수 없는 문자를 공백으로 바꾸고 공백을 하나로 줄인다. */
function toFileName(text: string): string {
	return text
		.replace(/[\\/:*?"<>|#^[\]]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/** 책 노트의 날짜 속성 값을 YYYY-MM-DD로 바꾼다. 비었거나 날짜가 아니면 undefined를 돌려준다. */
function toDateString(value: unknown): string | undefined {
	// YAML 날짜는 UTC 자정으로 읽히므로 ISO 문자열의 앞 열 자리가 적힌 날짜와 같다.
	if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value.toISOString().slice(0, 10);
	if (typeof value !== "string") return undefined;
	const date = value.trim();
	return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
}

/** title 속성이 비어 있으면 확장자를 뺀 파일 이름을 제목으로 쓴다. YAML이 숫자로 읽은 제목은 문자열로 바꾼다. */
function bookTitle(note: NoteFile): string {
	const title = note.frontmatter.title;
	if ((typeof title === "string" && title.trim()) || typeof title === "number") return String(title);
	return note.path.slice(note.path.lastIndexOf("/") + 1).replace(/\.md$/, "");
}

/** 최근 날짜가 앞에 오고 날짜가 없는 쪽은 뒤로 간다. */
function compareRecentFirst(a: string | undefined, b: string | undefined): number {
	if (a === b) return 0;
	if (a === undefined) return 1;
	if (b === undefined) return -1;
	return b.localeCompare(a);
}

export class Armarium {
	constructor(private readonly deps: ArmariumDeps) {}

	async registerBook(input: ManualBookInput): Promise<RegisterResult> {
		if (!toFileName(input.title)) return { ok: false, reason: "invalid-title" };

		const isbn = normalizeIsbn(input.isbn);
		if (isbn) {
			const existing = await this.findByIsbn(isbn);
			if (existing) return { ok: false, reason: "duplicate-isbn", existingPath: existing };
		}

		// 제목 말고는 비워 둘 수 있다. 빈 값은 속성을 만들지 않아 아직 모르는 정보로 남긴다.
		const authors = input.authors.map((a) => a.trim()).filter(Boolean);
		const path = await this.availableNotePath(input.title, authors);
		const frontmatter: Frontmatter = { title: input.title };
		if (authors.length > 0) frontmatter.author = authors;
		if (input.publisher.trim()) frontmatter.publisher = input.publisher.trim();
		if (input.publishedDate.trim()) frontmatter.published_date = input.publishedDate.trim();
		if (input.pages !== undefined) frontmatter.pages = input.pages;
		if (isbn) frontmatter.isbn = isbn;
		frontmatter.status = input.status;
		// 빈 날짜는 기억나지 않는 날짜로 보고 속성을 만들지 않는다.
		if (hasReadingDates(input.status)) {
			if (input.startDate) frontmatter.start_date = input.startDate;
			if (input.endDate) frontmatter.end_date = input.endDate;
		}
		frontmatter.created = this.deps.today();
		await this.deps.vault.createNote(path, frontmatter, QUOTE_SECTION);
		return { ok: true, path };
	}

	async listShelves(): Promise<Shelf[]> {
		const notes = await this.deps.vault.listNotes(BOOK_FOLDER);
		return SHELF_ORDER.map((status) => {
			const dateKey = SHELF_SORT_DATE[status];
			const books = notes
				.filter((note) => note.frontmatter.status === status)
				.map((note) => ({
					book: { path: note.path, title: bookTitle(note) },
					date: toDateString(note.frontmatter[dateKey]),
				}))
				// 날짜가 같으면 볼트 파일 순서에 따라 순서가 바뀌지 않도록 제목순으로 놓는다.
				.sort((a, b) => compareRecentFirst(a.date, b.date) || a.book.title.localeCompare(b.book.title, "ko"));
			return { status, books: books.map(({ book }) => book) };
		});
	}

	/** 제목, 제목 (저자), 제목 (저자) 2, 3 … 순서로 비어 있는 첫 경로를 고른다. */
	private async availableNotePath(title: string, authors: string[]): Promise<string> {
		const base = toFileName(title);
		const byline = authors.join(", ");
		const withAuthor = byline ? `${base} (${toFileName(byline)})` : base;
		for (const name of [base, withAuthor]) {
			const path = `${BOOK_FOLDER}/${name}.md`;
			if (!(await this.deps.vault.exists(path))) return path;
		}
		for (let n = 2; ; n++) {
			const path = `${BOOK_FOLDER}/${withAuthor} ${n}.md`;
			if (!(await this.deps.vault.exists(path))) return path;
		}
	}

	private async findByIsbn(isbn: string): Promise<string | undefined> {
		const notes = await this.deps.vault.listNotes(BOOK_FOLDER);
		// YAML이 ISBN을 숫자로 읽었을 수도 있어 문자열로 바꿔 비교한다.
		return notes.find((note) => normalizeIsbn(String(note.frontmatter.isbn ?? "")) === isbn)?.path;
	}
}
