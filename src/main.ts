import { Plugin } from "obsidian";
import { Armarium } from "./core/armarium";
import { localToday } from "./local-date";
import { ObsidianVault } from "./obsidian/obsidian-vault";
import { RegisterBookModal } from "./ui/register-book-modal";

export default class ArmariumPlugin extends Plugin {
	async onload(): Promise<void> {
		const armarium = new Armarium({ vault: new ObsidianVault(this.app), today: () => localToday() });

		this.addCommand({
			id: "register-book-manually",
			name: "책 직접 등록",
			callback: () => new RegisterBookModal(this.app, armarium).open(),
		});
	}
}
