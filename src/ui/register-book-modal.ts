import { type App, Modal, Notice } from "obsidian";
import { mount, unmount } from "svelte";
import type { Armarium, ManualBookInput } from "../core/armarium";
import RegisterBookForm from "./RegisterBookForm.svelte";

export class RegisterBookModal extends Modal {
	private form: ReturnType<typeof mount> | undefined;

	constructor(
		app: App,
		private readonly armarium: Armarium,
	) {
		super(app);
	}

	onOpen(): void {
		this.setTitle("책 직접 등록");
		this.form = mount(RegisterBookForm, {
			target: this.contentEl,
			props: {
				onSubmit: (input: ManualBookInput) => this.register(input),
				onCancel: () => this.close(),
			},
		});
	}

	onClose(): void {
		if (this.form) void unmount(this.form);
		this.form = undefined;
		this.contentEl.empty();
	}

	private async register(input: ManualBookInput): Promise<void> {
		const result = await this.armarium.registerBook(input);
		if (result.ok) {
			new Notice(`책을 등록했습니다: ${result.path}`);
			this.close();
			return;
		}
		switch (result.reason) {
			case "duplicate-isbn":
				new Notice(`이미 등록한 ISBN입니다: ${result.existingPath}`);
				break;
			case "invalid-title":
				new Notice("파일 이름으로 쓸 수 있는 글자가 제목에 없습니다.");
				break;
		}
	}
}
