import { type App, Modal } from "obsidian";
import { mount, unmount } from "svelte";
import type { Armarium, ManualBookInput } from "../core/armarium";
import RegisterBookForm from "./RegisterBookForm.svelte";
import { registerWithNotice } from "./register-notice";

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
		if (await registerWithNotice(() => this.armarium.registerBook(input))) this.close();
	}
}
