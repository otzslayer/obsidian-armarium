import { Notice, Plugin, type TFile } from "obsidian";
import { selectedAi } from "./ai/ai-settings";
import { BookAi } from "./ai/book-ai";
import { isAiServiceId } from "./ai/services";
import {
	Armarium,
	canApplyReadingAction,
	canSaveCurrentPage,
	isBookNotePath,
	isPageCount,
	isShelfBasis,
	type ReadingAction,
	type ShelfBasis,
} from "./core/armarium";
import { localToday } from "./local-date";
import { obsidianHttp, obsidianHttpBytes, obsidianHttpPost } from "./obsidian/obsidian-http";
import { ObsidianVault } from "./obsidian/obsidian-vault";
import { ArmariumSettingTab, type ArmariumSettings, DEFAULT_SETTINGS } from "./settings";
import { GoogleBooksSource } from "./sources/google-books";
import { OpenLibrarySource } from "./sources/open-library";
import { Yes24Source } from "./sources/yes24";
import { storedDetailWidth } from "./ui/bookshelf-layout";
import { BOOKSHELF_VIEW_TYPE, BookshelfView } from "./ui/bookshelf-view";
import { coverColorLoader } from "./ui/cover-color";
import { CurrentPageModal } from "./ui/current-page-modal";
import { fillBookHeightsWithNotice, fillHardcoversWithNotice } from "./ui/fill-notice";
import { readingActionWithNotice, toggleFavoriteWithNotice } from "./ui/reading-notice";
import { RegisterBookModal } from "./ui/register-book-modal";
import { regenerateWithNotice } from "./ui/register-notice";
import { SearchBookModal } from "./ui/search-book-modal";
import { READING_ACTION_LABELS } from "./ui/status-labels";

export default class ArmariumPlugin extends Plugin {
	settings: ArmariumSettings = { ...DEFAULT_SETTINGS };

	async onload(): Promise<void> {
		this.settings = { ...DEFAULT_SETTINGS, ...((await this.loadData()) as Partial<ArmariumSettings> | null) };
		if (!isShelfBasis(this.settings.shelfBasis)) this.settings.shelfBasis = DEFAULT_SETTINGS.shelfBasis;
		if (!isAiServiceId(this.settings.aiService)) this.settings.aiService = DEFAULT_SETTINGS.aiService;
		this.settings.detailWidth = storedDetailWidth(this.settings.detailWidth);
		this.addSettingTab(new ArmariumSettingTab(this.app, this, this.settings, () => this.saveData(this.settings)));

		const armarium = new Armarium({
			vault: new ObsidianVault(this.app),
			sources: [
				new Yes24Source(obsidianHttp, () => this.secret(this.settings.yes24SecretName) ?? "", obsidianHttpBytes),
				new GoogleBooksSource(obsidianHttp, () => this.secret(this.settings.googleBooksSecretName) ?? ""),
				new OpenLibrarySource(obsidianHttp),
			],
			ai: new BookAi(obsidianHttpPost, () => selectedAi(this.settings, (name) => this.secret(name) ?? "")),
			categories: () => this.settings.categories,
			today: () => localToday(),
		});

		// 책장을 닫았다 열어도 이미 뽑은 표지 대표색을 다시 받지 않도록 플러그인에 하나만 둔다.
		const loadCoverColor = coverColorLoader(obsidianHttpBytes);
		const shelfBasis = {
			get: () => this.settings.shelfBasis,
			set: async (basis: ShelfBasis) => {
				this.settings.shelfBasis = basis;
				await this.saveData(this.settings);
			},
		};
		const detailWidth = {
			get: () => this.settings.detailWidth,
			set: async (width: number) => {
				this.settings.detailWidth = width;
				await this.saveData(this.settings);
			},
		};
		this.registerView(
			BOOKSHELF_VIEW_TYPE,
			(leaf) => new BookshelfView(leaf, armarium, loadCoverColor, shelfBasis, detailWidth),
		);

		this.addCommand({
			id: "search-and-register-book",
			name: "책 검색해서 등록",
			callback: () => {
				if (!this.secret(this.settings.yes24SecretName)) {
					new Notice("책을 검색하려면 설정에서 YES24 API 키를 넣어야 합니다.");
					return;
				}
				new SearchBookModal(this.app, armarium).open();
			},
		});
		this.addCommand({
			id: "register-book-manually",
			name: "책 직접 등록",
			callback: () => new RegisterBookModal(this.app, armarium).open(),
		});
		this.addCommand({
			id: "regenerate-category-and-tags",
			name: "카테고리와 태그 다시 만들기",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || !isBookNotePath(file.path)) return false;
				if (!checking) void regenerateWithNotice(() => armarium.regenerateCategoryAndTags(file.path));
				return true;
			},
		});
		this.addCommand({
			id: "fill-book-heights",
			name: "책 높이 채우기",
			callback: () => {
				if (!this.secret(this.settings.yes24SecretName)) {
					new Notice("책 높이를 받으려면 설정에서 YES24 API 키를 넣어야 합니다.");
					return;
				}
				void fillBookHeightsWithNotice(() => armarium.fillBookHeights());
			},
		});
		this.addCommand({
			id: "fill-hardcovers",
			name: "양장본 표시 채우기",
			callback: () => {
				if (!this.secret(this.settings.yes24SecretName)) {
					new Notice("양장본인지 확인하려면 설정에서 YES24 API 키를 넣어야 합니다.");
					return;
				}
				void fillHardcoversWithNotice(() => armarium.fillHardcovers());
			},
		});
		const readingCommands: { id: string; action: ReadingAction }[] = [
			{ id: "mark-purchased", action: "purchase" },
			{ id: "start-reading", action: "start-reading" },
			{ id: "mark-finished", action: "finish" },
			{ id: "mark-abandoned", action: "abandon" },
			{ id: "start-rereading", action: "start-rereading" },
		];
		for (const { id, action } of readingCommands) {
			this.addCommand({
				id,
				name: READING_ACTION_LABELS[action],
				checkCallback: (checking) => {
					const book = this.activeBookNote();
					if (!book || !canApplyReadingAction(book.frontmatter.status, action)) return false;
					if (!checking) {
						void readingActionWithNotice(action, () => armarium.applyReadingAction(book.file.path, action));
					}
					return true;
				},
			});
		}
		this.addCommand({
			id: "save-current-page",
			name: "현재 쪽수 저장",
			checkCallback: (checking) => {
				const book = this.activeBookNote();
				if (!book || !canSaveCurrentPage(book.frontmatter.status)) return false;
				if (!checking) {
					const { current_page, pages } = book.frontmatter;
					new CurrentPageModal(this.app, armarium, book.file.path, {
						currentPage: isPageCount(current_page) ? current_page : undefined,
						pages: isPageCount(pages) ? pages : undefined,
					}).open();
				}
				return true;
			},
		});
		this.addCommand({
			id: "toggle-favorite",
			name: "즐겨찾기 추가 또는 해제",
			checkCallback: (checking) => {
				const book = this.activeBookNote();
				if (!book) return false;
				if (!checking) void toggleFavoriteWithNotice(() => armarium.toggleFavorite(book.file.path));
				return true;
			},
		});
		this.addCommand({
			id: "open-bookshelf",
			name: "책장 열기",
			callback: () => void this.openBookshelf(),
		});
		this.addRibbonIcon("library", "책장 열기", () => void this.openBookshelf());
	}

	/**
	 * 열린 책 노트와 그 속성. 명령 목록은 동기로 판단해야 해서 metadataCache를 읽는다.
	 * 캐시가 늦어도 핵심 모듈이 쓰는 순간의 속성으로 다시 판단하므로 잘못 바뀌지 않는다.
	 */
	private activeBookNote(): { file: TFile; frontmatter: Record<string, unknown> } | undefined {
		const file = this.app.workspace.getActiveFile();
		if (!file || !isBookNotePath(file.path)) return undefined;
		return { file, frontmatter: this.app.metadataCache.getFileCache(file)?.frontmatter ?? {} };
	}

	/** 설정에서 고른 비밀의 값. 고르지 않았거나 비어 있으면 null이다. */
	private secret(name: string): string | null {
		return name ? this.app.secretStorage.getSecret(name) || null : null;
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
