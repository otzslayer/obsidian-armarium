import { debounce, ItemView, Notice, type TAbstractFile, type WorkspaceLeaf } from "obsidian";
import { mount, unmount } from "svelte";
import { type Armarium, isBookNotePath, type Shelf, type ShelfBasis } from "../core/armarium";
import Bookshelf from "./Bookshelf.svelte";
import type { CoverColorLoader } from "./cover-color";
import { addQuoteWithNotice, saveRatingWithNotice, saveReviewWithNotice } from "./evaluation-notice";
import { confirmDeleteBook } from "./delete-book-modal";
import { deleteBookWithNotice } from "./delete-notice";
import { readingActionWithNotice, saveCurrentPageWithNotice, toggleFavoriteWithNotice } from "./reading-notice";

export const BOOKSHELF_VIEW_TYPE = "armarium-bookshelf";

/** 플러그인 설정에 남는 선반 기준. set은 설정 파일에 저장한다. */
export interface ShelfBasisSetting {
	get: () => ShelfBasis;
	set: (basis: ShelfBasis) => Promise<void>;
}

/** 플러그인 설정에 남는 상세 패널 폭(px). set은 설정 파일에 저장한다. */
export interface DetailWidthSetting {
	get: () => number;
	set: (width: number) => Promise<void>;
}

export class BookshelfView extends ItemView {
	private bookshelf: { setShelves: (shelves: Shelf[], basis: ShelfBasis) => void } | undefined;

	private refreshCount = 0;

	// 책 여러 권을 한꺼번에 고치거나 동기화로 파일이 몰려 바뀌어도 한 번만 다시 그린다.
	private readonly scheduleRefresh = debounce(() => void this.refresh(), 300, true);

	constructor(
		leaf: WorkspaceLeaf,
		private readonly armarium: Armarium,
		private readonly loadCoverColor: CoverColorLoader,
		private readonly shelfBasis: ShelfBasisSetting,
		private readonly detailWidth: DetailWidthSetting,
	) {
		super(leaf);
		this.icon = "library";
	}

	getViewType(): string {
		return BOOKSHELF_VIEW_TYPE;
	}

	getDisplayText(): string {
		return "책장";
	}

	async onOpen(): Promise<void> {
		this.bookshelf = mount(Bookshelf, {
			target: this.contentEl,
			props: {
				loadCoverColor: this.loadCoverColor,
				detailWidth: this.detailWidth.get(),
				onDetailWidthChange: (width) => void this.detailWidth.set(width),
				// 책 노트가 바뀌면 modify 이벤트로 책장을 다시 그리므로 상세 패널도 바뀐 독서 상태를 보여 준다.
				onReadingAction: (path, action) =>
					readingActionWithNotice(action, () => this.armarium.applyReadingAction(path, action)),
				onOpenNote: (path) => void this.openNote(path),
				onToggleFavorite: (path) => toggleFavoriteWithNotice(() => this.armarium.toggleFavorite(path)),
				onSaveCurrentPage: (path, page) => saveCurrentPageWithNotice(() => this.armarium.saveCurrentPage(path, page)),
				onSaveRating: (path, rating) => saveRatingWithNotice(() => this.armarium.saveRating(path, rating)),
				onSaveReview: (path, review) => saveReviewWithNotice(() => this.armarium.saveReview(path, review)),
				onAddQuote: (path, text, page) => addQuoteWithNotice(() => this.armarium.addQuote(path, text, page)),
				onBasisChange: (basis) => void this.changeBasis(basis),
				// 책 노트가 사라지면 delete 이벤트로 책장을 다시 그리고, 꺼낸 책이 없어져 상세 패널도 닫힌다.
				onDeleteBook: async (book) => {
					if (await confirmDeleteBook(this.app, book.title)) {
						await deleteBookWithNotice(() => this.armarium.deleteBook(book.path));
					}
				},
			},
		});
		// 볼트를 불러올 때는 기존 파일마다 create 이벤트가 나므로 레이아웃이 준비된 뒤에 구독한다.
		this.app.workspace.onLayoutReady(() => {
			const onChange = (file: TAbstractFile, oldPath?: string) => {
				if (isBookNotePath(file.path) || (oldPath !== undefined && isBookNotePath(oldPath))) this.scheduleRefresh();
			};
			this.registerEvent(this.app.vault.on("create", onChange));
			this.registerEvent(this.app.vault.on("modify", onChange));
			this.registerEvent(this.app.vault.on("delete", onChange));
			this.registerEvent(this.app.vault.on("rename", onChange));
		});
		await this.refresh();
	}

	async onClose(): Promise<void> {
		this.scheduleRefresh.cancel();
		if (this.bookshelf) await unmount(this.bookshelf);
		this.bookshelf = undefined;
	}

	/** 책장을 그대로 두고 새 탭에서 책 노트를 연다. openLinkText는 없는 노트를 새로 만들어서 쓰지 않는다. */
	private async openNote(path: string): Promise<void> {
		const file = this.app.vault.getFileByPath(path);
		if (!file) {
			new Notice("책 노트를 찾지 못했습니다.");
			return;
		}
		await this.app.workspace.getLeaf("tab").openFile(file);
	}

	/** 고른 선반 기준을 설정에 남기고 책장을 바로 다시 그린다. */
	private async changeBasis(basis: ShelfBasis): Promise<void> {
		await this.shelfBasis.set(basis);
		await this.refresh();
	}

	private async refresh(): Promise<void> {
		// 갱신이 겹치면 늦게 끝난 이전 갱신이 새 목록을 덮어쓰지 않도록 마지막 요청만 반영한다.
		const request = ++this.refreshCount;
		try {
			const basis = this.shelfBasis.get();
			const shelves = await this.armarium.listShelves(basis);
			if (request === this.refreshCount) this.bookshelf?.setShelves(shelves, basis);
		} catch (error) {
			console.error("Armarium: 책장을 그리지 못함", error);
		}
	}
}
