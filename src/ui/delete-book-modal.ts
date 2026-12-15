import { type App, Modal } from "obsidian";

/** 책을 지우기 전에 확인을 받는 창. 삭제를 누르면 true, 취소하거나 창을 닫으면 false로 끝난다. */
export function confirmDeleteBook(app: App, title: string): Promise<boolean> {
	return new Promise((resolve) => new DeleteBookModal(app, title, resolve).open());
}

class DeleteBookModal extends Modal {
	private confirmed = false;

	constructor(
		app: App,
		private readonly title: string,
		private readonly resolve: (confirmed: boolean) => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.setTitle("책 삭제");
		this.contentEl.createEl("p", { text: `"${this.title}" 책 노트를 Obsidian의 "삭제한 파일" 설정에 따라 지웁니다.` });
		const buttons = this.contentEl.createDiv({ cls: "modal-button-container" });
		buttons.createEl("button", { text: "삭제", cls: "mod-warning" }).addEventListener("click", () => {
			this.confirmed = true;
			this.close();
		});
		buttons.createEl("button", { text: "취소" }).addEventListener("click", () => this.close());
	}

	onClose(): void {
		this.contentEl.empty();
		this.resolve(this.confirmed);
	}
}
