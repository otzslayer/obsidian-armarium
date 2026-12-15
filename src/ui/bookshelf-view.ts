import { debounce, ItemView, type TAbstractFile, type WorkspaceLeaf } from "obsidian";
import { mount, unmount } from "svelte";
import { type Armarium, isBookNotePath, type Shelf } from "../core/armarium";
import Bookshelf from "./Bookshelf.svelte";
import type { CoverColorLoader } from "./cover-color";

export const BOOKSHELF_VIEW_TYPE = "armarium-bookshelf";

export class BookshelfView extends ItemView {
	private bookshelf: { setShelves: (shelves: Shelf[]) => void } | undefined;

	private refreshCount = 0;

	// 책 여러 권을 한꺼번에 고치거나 동기화로 파일이 몰려 바뀌어도 한 번만 다시 그린다.
	private readonly scheduleRefresh = debounce(() => void this.refresh(), 300, true);

	constructor(
		leaf: WorkspaceLeaf,
		private readonly armarium: Armarium,
		private readonly loadCoverColor: CoverColorLoader,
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
		this.bookshelf = mount(Bookshelf, { target: this.contentEl, props: { loadCoverColor: this.loadCoverColor } });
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

	private async refresh(): Promise<void> {
		// 갱신이 겹치면 늦게 끝난 이전 갱신이 새 목록을 덮어쓰지 않도록 마지막 요청만 반영한다.
		const request = ++this.refreshCount;
		try {
			const shelves = await this.armarium.listShelves();
			if (request === this.refreshCount) this.bookshelf?.setShelves(shelves);
		} catch (error) {
			console.error("Armarium: 책장을 그리지 못함", error);
		}
	}
}
