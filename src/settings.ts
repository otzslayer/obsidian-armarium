import { type App, PluginSettingTab, SecretComponent, Setting, type Plugin } from "obsidian";

/** data.json에 남는 설정. 키 값은 비밀 저장소에 있고 여기에는 비밀의 이름만 남긴다. */
export interface ArmariumSettings {
	yes24SecretName: string;
	/** 비워 두면 Google Books를 건너뛰고 YES24 다음에 바로 Open Library를 검색한다. */
	googleBooksSecretName: string;
}

export const DEFAULT_SETTINGS: ArmariumSettings = { yes24SecretName: "", googleBooksSecretName: "" };

export class ArmariumSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		plugin: Plugin,
		private readonly settings: ArmariumSettings,
		private readonly save: () => Promise<void>,
	) {
		super(app, plugin);
	}

	display(): void {
		this.containerEl.empty();
		new Setting(this.containerEl)
			.setName("YES24 API 키")
			.setDesc(
				"Obsidian 비밀 저장소에서 YES24 키를 고르거나 새로 만듭니다. 키는 플러그인 설정 파일에 저장하지 않습니다.",
			)
			.addComponent((el) =>
				new SecretComponent(this.app, el).setValue(this.settings.yes24SecretName).onChange(async (name) => {
					this.settings.yes24SecretName = name ?? "";
					await this.save();
				}),
			);
		new Setting(this.containerEl)
			.setName("Google Books API 키 (선택)")
			.setDesc(
				"YES24에 없는 원서를 Google Books에서 찾을 때 씁니다. 비워 두면 Google Books를 건너뛰고 Open Library에서 찾습니다.",
			)
			.addComponent((el) =>
				new SecretComponent(this.app, el).setValue(this.settings.googleBooksSecretName).onChange(async (name) => {
					this.settings.googleBooksSecretName = name ?? "";
					await this.save();
				}),
			);
	}
}
