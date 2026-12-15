import { type App, Modal } from "obsidian";
import { mount, unmount } from "svelte";
import type { Armarium } from "../core/armarium";
import CurrentPageForm from "./CurrentPageForm.svelte";
import { saveCurrentPageWithNotice } from "./reading-notice";

/** 열린 책 노트의 현재 쪽수를 입력받아 저장하는 창. */
export class CurrentPageModal extends Modal {
	private form: ReturnType<typeof mount> | undefined;

	constructor(
		app: App,
		private readonly armarium: Armarium,
		private readonly path: string,
		/** 창을 열 때 책 노트에 적혀 있던 현재 쪽수와 책의 쪽수. */
		private readonly initial: { currentPage?: number; pages?: number },
	) {
		super(app);
	}

	onOpen(): void {
		this.setTitle("현재 쪽수 저장");
		this.form = mount(CurrentPageForm, {
			target: this.contentEl,
			props: {
				...this.initial,
				onSubmit: (page: number) => this.save(page),
				onCancel: () => this.close(),
			},
		});
	}

	onClose(): void {
		if (this.form) void unmount(this.form);
		this.form = undefined;
		this.contentEl.empty();
	}

	private async save(page: number): Promise<void> {
		if (await saveCurrentPageWithNotice(() => this.armarium.saveCurrentPage(this.path, page))) this.close();
	}
}
