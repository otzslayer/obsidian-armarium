import { type App, PluginSettingTab, SecretComponent, Setting, type Plugin } from "obsidian";
import { AI_SETTING_KEYS, type AiSettings, DEFAULT_AI_SETTINGS } from "./ai/ai-settings";
import { AI_SERVICES, isAiServiceId } from "./ai/services";
import type { ShelfBasis } from "./core/armarium";
import { categoryList, DEFAULT_CATEGORIES } from "./core/categories";
import { DETAIL_PANEL_WIDTH_PX } from "./ui/bookshelf-layout";

/** data.json에 남는 설정. 키 값은 비밀 저장소에 있고 여기에는 비밀의 이름만 남긴다. */
export interface ArmariumSettings extends AiSettings {
	yes24SecretName: string;
	/** 비워 두면 Google Books를 건너뛰고 YES24 다음에 바로 Open Library를 검색한다. */
	googleBooksSecretName: string;
	/** 출처가 카테고리를 주지 않은 책에 AI 서비스가 고를 카테고리 목록(ADR-0002). */
	categories: string[];
	/** 책장에서 마지막으로 고른 선반 기준. 책장을 다시 열어도 같은 기준으로 그린다. */
	shelfBasis: ShelfBasis;
	/** 책장 옆 상세 패널을 끌어 정한 폭(px). 책장을 다시 열어도 같은 폭으로 그린다. */
	detailWidth: number;
}

export const DEFAULT_SETTINGS: ArmariumSettings = {
	yes24SecretName: "",
	googleBooksSecretName: "",
	...DEFAULT_AI_SETTINGS,
	categories: [...DEFAULT_CATEGORIES],
	shelfBasis: "status",
	detailWidth: DETAIL_PANEL_WIDTH_PX,
};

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
		const { label, defaultModel } = AI_SERVICES[this.settings.aiService];
		const keys = AI_SETTING_KEYS[this.settings.aiService];
		new Setting(this.containerEl)
			.setName("AI 서비스")
			.setDesc("책을 등록할 때 카테고리를 고르고 태그를 붙일 서비스입니다. 고른 서비스에만 책 정보를 보냅니다.")
			.addDropdown((dropdown) => {
				for (const [id, service] of Object.entries(AI_SERVICES)) dropdown.addOption(id, service.label);
				dropdown.setValue(this.settings.aiService).onChange(async (id) => {
					if (!isAiServiceId(id)) return;
					this.settings.aiService = id;
					await this.save();
					// 아래 키와 모델 칸을 새로 고른 서비스의 것으로 바꾼다.
					this.display();
				});
			});
		new Setting(this.containerEl)
			.setName(`${label} API 키 (선택)`)
			.setDesc("비워 두면 태그를 붙이지 않고, 카테고리는 YES24가 알려 준 책에만 남깁니다.")
			.addComponent((el) =>
				new SecretComponent(this.app, el).setValue(this.settings[keys.secretName]).onChange(async (name) => {
					this.settings[keys.secretName] = name ?? "";
					await this.save();
				}),
			);
		new Setting(this.containerEl)
			.setName(`${label} 모델`)
			.setDesc(`카테고리와 태그를 만들 모델입니다. 비워 두면 기본 모델 ${defaultModel}을 씁니다.`)
			.addText((text) =>
				text
					.setPlaceholder(defaultModel)
					.setValue(this.settings[keys.model])
					.onChange(async (value) => {
						this.settings[keys.model] = value.trim();
						await this.save();
					}),
			);
		new Setting(this.containerEl)
			.setName("카테고리 목록")
			.setDesc(
				"한 줄에 하나씩 적습니다. 원서처럼 YES24 국내도서 분류가 없는 책은 AI 서비스가 이 목록에서 하나를 고릅니다. 비우면 기본 목록으로 돌아갑니다.",
			)
			.addTextArea((text) => {
				text.inputEl.rows = 10;
				text.setValue(this.settings.categories.join("\n")).onChange(async (value) => {
					this.settings.categories = categoryList(value.split("\n"));
					await this.save();
				});
			});
	}
}
