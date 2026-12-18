<script lang="ts" module>
	import type { ReadingAction, ShelfBook } from "../core/armarium";

	/** 상세 패널의 조작. 책장이 받은 그대로 패널에 넘기고, 패널이 꺼낸 책의 경로나 책을 붙여 부른다. */
	export interface BookDetailActions {
		/** 독서 상태를 바꿨으면 true를 돌려준다. */
		onReadingAction?: (path: string, action: ReadingAction) => Promise<boolean>;
		onOpenNote?: (path: string) => void;
		/** 즐겨찾기에 추가하거나 뺐으면 true를 돌려준다. */
		onToggleFavorite?: (path: string) => Promise<boolean>;
		/** 아래 넷은 저장했으면 true를 돌려준다. */
		onSaveCurrentPage?: (path: string, page: number) => Promise<boolean>;
		onSaveRating?: (path: string, rating: number | undefined) => Promise<boolean>;
		onSaveReview?: (path: string, review: string) => Promise<boolean>;
		onAddQuote?: (path: string, text: string, page: number) => Promise<boolean>;
		/** 확인을 받은 뒤 Obsidian의 삭제한 파일 설정에 따라 책 노트를 지운다. 책 노트가 사라지면 책장이 패널을 닫는다. */
		onDeleteBook?: (book: ShelfBook) => Promise<void>;
	}
</script>

<script lang="ts">
	import {
		canRate,
		canSaveCurrentPage,
		formatReadingRecord,
		PAGE,
		type ReadingRecord,
		type ReadingStatus,
	} from "../core/armarium";
	import { tick } from "svelte";
	import { readingActionsOf, splitReadings } from "./detail-panel";
	import Icon from "./Icon.svelte";
	import QuoteSection from "./QuoteSection.svelte";
	import RatingStars from "./RatingStars.svelte";
	import ReviewEditor from "./ReviewEditor.svelte";
	import type { DetailPlacement } from "./bookshelf-layout";
	import type { DetailDrafts } from "./detail-drafts";
	import { progressLabel, READING_ACTION_LABELS, STATUS_LABELS } from "./status-labels";
	import { whileBusy } from "./while-busy";

	interface Props extends BookDetailActions {
		book: ShelfBook;
		/** 책장 옆에 놓이는지, 꺼낸 책의 선반 아래에 놓이는지. */
		placement?: DetailPlacement;
		/** 저장하지 않은 리뷰와 인용문. 책장이 들고 있어 패널을 다시 그려도 남는다. */
		drafts: DetailDrafts;
	}

	let {
		book,
		placement = "side",
		drafts,
		onReadingAction,
		onOpenNote,
		onToggleFavorite,
		onSaveCurrentPage,
		onSaveRating,
		onSaveReview,
		onAddQuote,
		onDeleteBook,
	}: Props = $props();

	/** 지금 독서 상태에서 쓸 수 있는 명령. 다음에 할 명령 하나만 강조한다. 날짜는 핵심 모듈이 명령에 맞춰 바꾼다. */
	const actions = $derived(readingActionsOf(book.status));
	/** 지금 회차는 독서 상태 옆에 붙이고 지난 회차만 접어 둔다. */
	const readings = $derived(splitReadings(book.readings, book.status));
	let applying = $state(false);
	/**
	 * 독서 상태를 바꾼 책과 바꾸기 전 상태. 명령이 끝나도 책장은 책 노트의 modify 이벤트를 받아 조금 늦게 다시 그려진다.
	 * 그 사이 이전 상태의 버튼을 누르면 쓸 수 없는 명령이 되므로, 패널이 새 상태를 받을 때까지 버튼을 막는다.
	 */
	let waiting = $state<{ path: string; status: ReadingStatus } | undefined>();
	const disabled = $derived(applying || (waiting?.path === book.path && waiting.status === book.status));

	// 새 상태를 받았거나 다른 책을 꺼냈으면 기다림을 끝낸다. 남겨 두면 나중에 같은 상태로 돌아왔을 때 버튼이 막힌다.
	$effect(() => {
		if (waiting && (waiting.path !== book.path || waiting.status !== book.status)) waiting = undefined;
	});

	function recordText(record: ReadingRecord): string {
		return record.startDate || record.endDate ? formatReadingRecord(record) : "날짜 없음";
	}

	/**
	 * 패널과 입력란의 이름은 보이는 제목을 가리켜 붙인다. Obsidian은 aria-label을 마우스를 올리면 툴팁으로 띄워서,
	 * 화면에 이미 보이는 "책 상세", "리뷰" 같은 이름이 패널 위 어디서나 다시 떠오른다. 아이콘 버튼은 보이는 글이
	 * 없어서 aria-label로 이름을 붙이고, 그 툴팁이 버튼이 하는 일을 알려 준다.
	 */
	const id = $props.id();

	/** 삭제 확인이나 삭제가 끝나기 전에 다시 눌러 확인 창이 겹치지 않게 한다. */
	let deleting = $state(false);

	async function deleteBook() {
		await whileBusy(
			(busy) => (deleting = busy),
			async () => onDeleteBook?.(book),
		);
	}

	async function apply(action: ReadingAction) {
		const before = { path: book.path, status: book.status };
		const applied = await whileBusy(
			(busy) => (applying = busy),
			async () => onReadingAction?.(before.path, action),
		);
		if (applied) waiting = before;
	}

	/**
	 * 진행률 옆에서 여는 현재 쪽수 입력란을 연 책과 그때의 독서 상태. 책장은 책 노트가 바뀔 때마다 같은 책을 새
	 * 객체로 넘기므로, 객체가 아니라 경로와 상태를 견줘 다른 책을 꺼내거나 독서 상태가 바뀌었을 때만 닫는다.
	 */
	let pageFor = $state<{ path: string; status: ReadingStatus } | undefined>();
	const pageOpen = $derived(pageFor?.path === book.path && pageFor.status === book.status);
	let page = $state<number | null>(null);
	let savingPage = $state(false);
	const canRecordPage = $derived(onSaveCurrentPage !== undefined && canSaveCurrentPage(book.status));
	let pageButton = $state<HTMLButtonElement | undefined>();

	function openPage() {
		page = null;
		pageFor = { path: book.path, status: book.status };
	}

	/**
	 * 입력란을 닫는다. 초점이 있던 입력란이 사라지면 초점이 패널 밖으로 빠져 Esc로 책을 돌려놓지 못하므로,
	 * 다시 나타난 쪽수 기록 버튼으로 초점을 옮긴다.
	 */
	async function closePage() {
		pageFor = undefined;
		await tick();
		pageButton?.focus();
	}

	async function savePage(event: SubmitEvent) {
		event.preventDefault();
		if (page === null) return;
		const value = page;
		const saved = await whileBusy(
			(busy) => (savingPage = busy),
			async () => (await onSaveCurrentPage?.(book.path, value)) ?? false,
		);
		if (saved) await closePage();
	}

	function focusOnMount(node: HTMLInputElement) {
		node.focus();
	}
</script>

<aside class="armarium-book-detail" class:below-shelf={placement === "below-shelf"} aria-labelledby="{id}-title">
	<!-- 어떤 책인지를 먼저 보여 준다. 저자와 번역자는 라벨 칸 대신 제목 아래에 지음, 옮김을 붙여 쓴다. -->
	<header class="armarium-book-detail-head">
		<h3 class="armarium-book-detail-title" id="{id}-title">{book.title}</h3>
		<button
			type="button"
			class="clickable-icon armarium-icon-button armarium-favorite-button"
			aria-label="즐겨찾기"
			aria-pressed={book.favorite === true}
			onclick={() => void onToggleFavorite?.(book.path)}
		>
			<Icon name="bookmark" />
		</button>
		<button
			type="button"
			class="clickable-icon armarium-icon-button"
			aria-label="책 노트 열기"
			onclick={() => onOpenNote?.(book.path)}
		>
			<Icon name="file-text" />
		</button>
		{#if book.authors}<p class="armarium-book-detail-byline">{book.authors.join(", ")} 지음</p>{/if}
		{#if book.translators}<p class="armarium-book-detail-secondary">{book.translators.join(", ")} 옮김</p>{/if}
		{#if book.originalTitle}<p class="armarium-book-detail-secondary">원제 {book.originalTitle}</p>{/if}
	</header>

	<!-- 독서 상태와 그 상태를 바꾸는 명령, 진행률, 평점을 한 묶음에 모은다. 패널에서 배경을 칠한 곳은 이 묶음뿐이다. -->
	<section class="armarium-book-detail-now" aria-labelledby="{id}-status">
		<div class="armarium-now-line">
			<span class="armarium-now-status" id="{id}-status">{STATUS_LABELS[book.status]}</span>
			{#if readings.current}<span class="armarium-now-date">{formatReadingRecord(readings.current)}</span>{/if}
		</div>
		<!-- 책장은 책등과 표지를 가리지 않도록 진행률을 그리지 않고 상세 패널에서만 보여 준다. -->
		{#if book.progress !== undefined || canRecordPage}
			<div class="armarium-now-progress">
				{#if book.progress !== undefined}
					<progress max="1" value={book.progress} aria-labelledby="{id}-progress"></progress>
				{/if}
				<div class="armarium-now-progress-line">
					<span id="{id}-progress">
						<!-- 진행률은 책 노트에 현재 쪽수와 책의 쪽수가 모두 있어야 계산한다. -->
						{book.progress !== undefined ? progressLabel(book.progress) : "진행률 없음"}
					</span>
					{#if canRecordPage && !pageOpen}
						<button type="button" class="armarium-link-button" bind:this={pageButton} onclick={openPage}>
							쪽수 기록
						</button>
					{/if}
				</div>
				{#if pageOpen}
					<form class="armarium-edit-row" onsubmit={savePage}>
						<label class="armarium-now-page">
							현재 쪽수
							<input type="number" min={PAGE.min} step={PAGE.step} bind:value={page} required use:focusOnMount />
						</label>
						<button type="button" class="armarium-quiet-button" onclick={closePage}>취소</button>
						<button type="submit" class="mod-cta" disabled={savingPage || page === null}>저장</button>
					</form>
				{/if}
			</div>
		{/if}
		<!-- 평점은 다 읽음이나 중단인 책에만 매긴다. 다시 읽는 중인 책의 이전 평점은 보여 주기만 한다. -->
		{#if canRate(book.status) || book.rating !== undefined}
			<RatingStars
				rating={book.rating}
				onSave={canRate(book.status) && onSaveRating ? (rating) => onSaveRating(book.path, rating) : undefined}
			/>
		{/if}
		<div class="armarium-now-actions">
			{#if actions.primary}
				<button type="button" class="mod-cta" {disabled} onclick={() => actions.primary && apply(actions.primary)}>
					{READING_ACTION_LABELS[actions.primary]}
				</button>
			{/if}
			{#if actions.others.length > 0}
				<div class="armarium-now-others">
					{#each actions.others as action (action)}
						<button
							type="button"
							class:armarium-quiet-button={actions.primary !== undefined}
							{disabled}
							onclick={() => apply(action)}
						>
							{READING_ACTION_LABELS[action]}
						</button>
					{/each}
				</div>
			{/if}
		</div>
		{#if readings.past.length > 0}
			<details class="armarium-now-past">
				<summary><Icon name="chevron-right" />지난 독서 기록 {readings.past.length}</summary>
				<ol>
					{#each readings.past as record, index (index)}<li>{recordText(record)}</li>{/each}
				</ol>
			</details>
		{/if}
	</section>

	<dl class="armarium-book-detail-props">
		<dt>카테고리</dt>
		<dd class:armarium-empty={!book.category}>{book.category ?? "미분류"}</dd>
		{#if book.tags}
			<dt>태그</dt>
			<dd class="armarium-book-detail-tags">
				{#each book.tags as tag (tag)}<span class="armarium-book-detail-tag">#{tag}</span>{/each}
			</dd>
		{/if}
	</dl>

	<!-- 다른 책을 꺼내면 쓰던 리뷰와 인용문이 그 책으로 넘어가지 않도록 입력란을 새로 만든다. -->
	{#key book.path}
		<section class="armarium-book-detail-section">
			<ReviewEditor
				labelId="{id}-review"
				path={book.path}
				review={book.review}
				{drafts}
				onSave={onSaveReview && ((review) => onSaveReview(book.path, review))}
			/>
		</section>
		<section class="armarium-book-detail-section">
			<QuoteSection
				labelId="{id}-quotes"
				path={book.path}
				quotes={book.quotes}
				{drafts}
				onAdd={onAddQuote && ((text, page) => onAddQuote(book.path, text, page))}
			/>
		</section>
	{/key}

	<!-- 되돌리기 어려운 삭제는 자주 쓰는 버튼과 떨어뜨려 맨 아래에 구분선을 두고 조용하게 둔다. -->
	<div class="armarium-book-detail-foot">
		<button type="button" class="armarium-book-detail-delete" disabled={deleting} onclick={deleteBook}>책 삭제</button>
	</div>
</aside>

<style>
	/*
	 * 바깥 폭이 detailPlacement가 쓰는 DETAIL_PANEL_WIDTH_PX와 같도록 여백을 폭 안에 넣는다. Obsidian은
	 * 모든 요소에 border-box를 쓰지만, 그 규칙이 없는 곳에서는 여백만큼 패널이 넓어져 선반 영역이 좁아진다.
	 * 묶음 사이는 구분선 대신 넓은 간격과 절 제목으로 나누고, 구분선은 책 삭제 위에만 둔다.
	 */
	.armarium-book-detail {
		box-sizing: border-box;
		flex: 0 0 var(--detail-width);
		align-self: flex-start;
		display: flex;
		flex-direction: column;
		gap: var(--size-4-6);
		/* 책장 옆에서는 화면 높이를 넘는 내용을 패널 안에서 세로로만 스크롤한다. */
		max-height: 100%;
		overflow: hidden auto;
		padding: var(--size-4-4);
		/* 책이 나오는 동안 패널도 함께 들어온다. 다른 책을 꺼낼 때는 패널이 그대로 있어 되풀이하지 않는다. */
		animation: armarium-detail-in 0.25s cubic-bezier(0.22, 1, 0.36, 1);
		/* 긴 원제나 태그도 패널 폭 안에서 줄을 바꾼다. */
		overflow-wrap: anywhere;
		/* 좁은 옆 패널이라 본문을 Obsidian 사이드바 글자 크기에 맞춘다. 제목, 값, 보조 정보, 라벨 네 역할만 쓴다. */
		font-size: var(--font-ui-medium);
		line-height: 1.5;
	}
	/* 선반 아래에서는 선반 판자 바로 밑에 이어 붙이고 선반과 함께 스크롤한다. 넓은 화면에서도 입력란이 너무 길어지지 않게 폭을 묶는다. */
	.armarium-book-detail.below-shelf {
		max-width: 40rem;
		max-height: none;
		overflow: visible;
		padding: var(--size-4-4) 0 var(--size-4-6);
		/* 선반 밑에서 내려오듯 나타난다. */
		--detail-from: translateY(-8px);
	}
	@keyframes armarium-detail-in {
		from {
			opacity: 0;
			transform: var(--detail-from, translateX(16px));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.armarium-book-detail {
			--detail-from: none;
		}
		.armarium-now-past summary :global(.armarium-icon) {
			transition: none;
		}
	}

	/* 제목 오른쪽에 즐겨찾기와 책 노트 열기 아이콘을 두고, 저자와 번역자, 원제는 그 아래 줄에 패널 폭 전체로 놓는다. */
	.armarium-book-detail-head {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: start;
		column-gap: var(--size-4-1);
	}
	/* 즐겨찾기한 책은 책갈피를 채워 그린다. */
	.armarium-favorite-button[aria-pressed="true"] :global(.armarium-icon) {
		fill: currentColor;
	}
	.armarium-book-detail-head p {
		grid-column: 1 / -1;
		margin: var(--size-4-1) 0 0;
	}
	.armarium-book-detail-title {
		margin: 0 0 var(--size-4-1);
		font-size: var(--font-ui-large);
		font-weight: var(--font-semibold);
		line-height: 1.3;
		text-wrap: balance;
	}
	/* 번역자와 원제는 저자보다 한 단계 작고 흐리게 둔다. */
	.armarium-book-detail-secondary {
		color: var(--text-muted);
		font-size: var(--font-ui-small);
	}

	/* 독서 상태 묶음은 패널에서 유일하게 배경을 칠해 다른 묶음보다 먼저 눈에 들어오게 한다. */
	.armarium-book-detail-now {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-2);
		padding: var(--size-4-3);
		border-radius: var(--radius-m);
		background: var(--background-secondary);
	}
	.armarium-now-line {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		column-gap: var(--size-4-2);
	}
	.armarium-now-status {
		font-weight: var(--font-semibold);
	}
	/* 날짜 중간에서 끊지 않고 물결표 앞뒤 공백에서만 줄을 바꾼다. */
	.armarium-now-date,
	.armarium-now-past ol {
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		font-variant-numeric: tabular-nums;
		overflow-wrap: normal;
	}
	.armarium-now-progress {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-1);
	}
	/* Obsidian은 Chromium이라 진행률 막대를 webkit 의사 요소로 칠한다. 강조색은 테마를 따른다. */
	.armarium-now-progress progress {
		appearance: none;
		width: 100%;
		height: 6px;
		border: none;
		border-radius: 3px;
		overflow: hidden;
		background: var(--background-modifier-border);
	}
	.armarium-now-progress progress::-webkit-progress-bar {
		background: var(--background-modifier-border);
	}
	.armarium-now-progress progress::-webkit-progress-value {
		border-radius: 3px;
		background: var(--interactive-accent);
	}
	.armarium-now-progress-line {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--size-4-2);
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		font-variant-numeric: tabular-nums;
	}
	.armarium-now-page {
		display: flex;
		align-items: center;
		gap: var(--size-4-2);
		margin-right: auto;
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		white-space: nowrap;
	}
	.armarium-now-page input {
		width: 4.5em;
	}
	/* 강조한 명령은 한 줄을 다 쓰고, 나머지 명령은 그 아래에 놓는다. 좁은 패널에서 넘치지 않게 줄을 바꾼다. */
	.armarium-now-actions {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-1);
		margin-top: var(--size-4-1);
	}
	.armarium-now-others {
		display: flex;
		flex-wrap: wrap;
		gap: var(--size-4-1) var(--size-4-2);
	}
	.armarium-now-others > button {
		flex: 1 1 auto;
	}
	.armarium-now-past summary {
		display: flex;
		align-items: center;
		gap: var(--size-4-1);
		width: fit-content;
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		cursor: var(--cursor);
		list-style: none;
		--icon-size: 12px;
	}
	.armarium-now-past summary::-webkit-details-marker {
		display: none;
	}
	.armarium-now-past summary :global(.armarium-icon) {
		transition: transform 0.15s ease-out;
	}
	.armarium-now-past[open] summary :global(.armarium-icon) {
		transform: rotate(90deg);
	}
	.armarium-now-past ol {
		margin: var(--size-4-1) 0 0;
		padding-left: 1.4em;
	}

	/* 라벨 칸은 Obsidian Properties처럼 고정 폭으로 두고, 값 칸은 남은 폭만큼 쓴다. 값 칸이 줄어들 수 있어야 패널이 넘치지 않는다. */
	.armarium-book-detail-props {
		display: grid;
		grid-template-columns: 4.5em minmax(0, 1fr);
		align-items: baseline;
		gap: var(--size-4-2);
		margin: 0;
		font-size: var(--font-ui-small);
	}
	dt {
		color: var(--text-muted);
		white-space: nowrap;
	}
	dd {
		margin: 0;
	}
	.armarium-book-detail-tags {
		display: flex;
		flex-wrap: wrap;
		gap: var(--size-4-1);
	}
	.armarium-book-detail-tag {
		padding: 0 var(--size-4-2);
		border-radius: var(--radius-s);
		background: var(--tag-background);
		color: var(--tag-color);
		font-size: var(--font-ui-smaller);
	}

	.armarium-book-detail-foot {
		display: flex;
		justify-content: flex-end;
		padding-top: var(--size-4-3);
		border-top: 1px solid var(--background-modifier-border);
	}
	/* 맨 아래의 삭제 버튼은 오른쪽에 빨간 글자로만 둔다. */
	.armarium-book-detail-delete {
		padding: var(--size-4-1) var(--size-4-2);
		border: none;
		background: none;
		box-shadow: none;
		color: var(--text-error);
		font-size: var(--font-ui-small);
	}
	/* Obsidian의 --background-modifier-error-hover는 불투명한 빨강이라 빨간 글자가 묻힌다. 같은 빨강을 옅게 깐다. */
	.armarium-book-detail-delete:hover:not(:disabled) {
		background: rgba(var(--color-red-rgb), 0.1);
	}
	/* 위에서 지운 그림자가 Obsidian 버튼의 초점 표시라서 키보드 초점은 테두리로 다시 그린다. */
	.armarium-book-detail-delete:focus-visible {
		outline: 2px solid var(--text-error);
		outline-offset: 1px;
	}

	/* 아래는 리뷰와 인용문 컴포넌트도 함께 쓰는 모양이다. 상세 패널 안에서만 걸리도록 패널 클래스 아래에 둔다. */
	/* 절 제목 줄: 왼쪽에 제목, 오른쪽에 아이콘 버튼. 버튼이 없어도 높이가 같도록 최소 높이를 둔다. */
	.armarium-book-detail :global(.armarium-section-head) {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: var(--size-4-6);
		margin-bottom: var(--size-4-2);
	}
	.armarium-book-detail :global(.armarium-section-head h4) {
		margin: 0;
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		font-weight: var(--font-semibold);
	}
	/* 아이콘 버튼은 Obsidian의 clickable-icon처럼 테두리 없이 두고, 테마나 미리보기의 기본 버튼 모양이 끼어들지 않게 직접 정한다. */
	.armarium-book-detail :global(.armarium-icon-button) {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		width: auto;
		height: auto;
		padding: var(--size-4-1);
		border: none;
		border-radius: var(--radius-s);
		background: none;
		box-shadow: none;
		color: var(--text-muted);
	}
	.armarium-book-detail :global(.armarium-icon-button:hover) {
		background: var(--background-modifier-hover);
		color: var(--text-normal);
	}
	/* 비어 있는 리뷰와 인용문 자리. 누르면 입력란이 열리므로 버튼이지만 입력란처럼 보이게 점선 테두리를 쓴다. */
	.armarium-book-detail :global(.armarium-placeholder) {
		box-sizing: border-box;
		width: 100%;
		height: auto;
		justify-content: flex-start;
		padding: var(--size-4-2) var(--size-4-3);
		border: 1px dashed var(--background-modifier-border);
		border-radius: var(--radius-s);
		background: none;
		box-shadow: none;
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		font-weight: normal;
		text-align: left;
	}
	.armarium-book-detail :global(.armarium-placeholder:hover) {
		border-color: var(--background-modifier-border-hover, var(--background-modifier-border));
		background: var(--background-modifier-hover);
	}
	.armarium-book-detail :global(.armarium-empty) {
		margin: 0;
		color: var(--text-muted);
	}
	/* 입력란 아래 버튼 줄: 왼쪽에 상태나 쪽수, 오른쪽에 취소와 저장. */
	.armarium-book-detail :global(.armarium-edit-row) {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		align-items: center;
		gap: var(--size-4-2);
		margin-top: var(--size-4-2);
	}
	.armarium-book-detail :global(.armarium-edit-hint) {
		margin-right: auto;
		color: var(--text-muted);
		font-size: var(--font-ui-smaller);
	}
	/* 강조하지 않는 명령과 취소는 테두리와 그림자를 뺀 글자 버튼으로 둔다. */
	.armarium-book-detail :global(.armarium-quiet-button),
	.armarium-book-detail :global(.armarium-link-button) {
		border: none;
		background: none;
		box-shadow: none;
		color: var(--text-muted);
		font-weight: normal;
	}
	.armarium-book-detail :global(.armarium-quiet-button:hover:not(:disabled)) {
		background: var(--background-modifier-hover);
		color: var(--text-normal);
	}
	/* 쪽수 기록은 진행률 줄 안의 밑줄 글자. 강조색 글자는 회색 바탕에서 대비가 모자라 본문색을 쓴다. */
	.armarium-book-detail :global(.armarium-link-button) {
		height: auto;
		padding: 0 var(--size-4-1);
		color: var(--text-normal);
		font-size: var(--font-ui-small);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	/* 그림자를 지운 버튼은 Obsidian의 초점 표시도 사라지므로 키보드 초점을 테두리로 다시 그린다. */
	.armarium-book-detail :global(.armarium-quiet-button:focus-visible),
	.armarium-book-detail :global(.armarium-link-button:focus-visible),
	.armarium-book-detail :global(.armarium-placeholder:focus-visible),
	.armarium-book-detail :global(.armarium-icon-button:focus-visible) {
		outline: 2px solid var(--interactive-accent);
		outline-offset: 1px;
	}
</style>
