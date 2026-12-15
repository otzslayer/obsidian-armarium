import { Plugin } from "obsidian";
import { Armarium } from "./core/armarium";
import { localToday } from "./local-date";
import { ObsidianVault } from "./obsidian/obsidian-vault";
import { BOOKSHELF_VIEW_TYPE, BookshelfView } from "./ui/bookshelf-view";
import { RegisterBookModal } from "./ui/register-book-modal";

export default class ArmariumPlugin extends Plugin {
	async onload(): Promise<void> {
		const armarium = new Armarium({ vault: new ObsidianVault(this.app), today: () => localToday() });

		this.registerView(BOOKSHELF_VIEW_TYPE, (leaf) => new BookshelfView(leaf, armarium));

		this.addCommand({
			id: "register-book-manually",
			name: "책 직접 등록",
			callback: () => new RegisterBookModal(this.app, armarium).open(),
		});
		this.addCommand({
			id: "open-bookshelf",
			name: "책장 열기",
			callback: () => void this.openBookshelf(),
		});
		this.addRibbonIcon("library", "책장 열기", () => void this.openBookshelf());
	}

	/** 이미 열린 책장이 있으면 새로 만들지 않고 그 탭을 앞으로 가져온다. */
	private async openBookshelf(): Promise<void> {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(BOOKSHELF_VIEW_TYPE)[0];
		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: BOOKSHELF_VIEW_TYPE, active: true });
		}
		await workspace.revealLeaf(leaf);
	}
}
