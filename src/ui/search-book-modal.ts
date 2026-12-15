import { type App, Modal, Notice } from "obsidian";
import { mount, unmount } from "svelte";
import type { Armarium, ReadingInput } from "../core/armarium";
import type { BookCandidate } from "../core/metadata-source";
import { registerWithNotice } from "./register-notice";
import SearchBookForm from "./SearchBookForm.svelte";

export class SearchBookModal extends Modal {
	private form: ReturnType<typeof mount> | undefined;

	constructor(
		app: App,
		private readonly armarium: Armarium,
	) {
		super(app);
	}

	onOpen(): void {
		this.setTitle("책 검색해서 등록");
		this.form = mount(SearchBookForm, {
			target: this.contentEl,
			props: {
				onSearch: (query: string) => this.search(query),
				onRegister: (sourceId: string, reading: ReadingInput) => this.register(sourceId, reading),
				onCancel: () => this.close(),
			},
		});
	}

	onClose(): void {
		if (this.form) void unmount(this.form);
		this.form = undefined;
		this.contentEl.empty();
	}

	private async search(query: string): Promise<BookCandidate[]> {
		try {
			return await this.armarium.searchBooks(query);
		} catch (error) {
			console.error("Armarium: 책 검색 실패", error);
			new Notice(`책을 검색하지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
			return [];
		}
	}

	private async register(sourceId: string, reading: ReadingInput): Promise<void> {
		if (await registerWithNotice(() => this.armarium.registerFromSource(sourceId, reading))) this.close();
	}
}
