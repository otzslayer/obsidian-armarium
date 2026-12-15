<script lang="ts" module>
	import type { ReadingAction, ShelfBook } from "../core/armarium";

	/** 상세 패널의 조작. 책장이 받은 그대로 패널에 넘기고, 패널이 꺼낸 책의 경로나 책을 붙여 부른다. */
	export interface BookDetailActions {
		/** 독서 상태를 바꿨으면 true를 돌려준다. */
		onReadingAction?: (path: string, action: ReadingAction) => Promise<boolean>;
		onOpenNote?: (path: string) => void;
		/** 아래 셋은 저장했으면 true를 돌려준다. */
		onSaveRating?: (path: string, rating: number | undefined) => Promise<boolean>;
		onSaveReview?: (path: string, review: string) => Promise<boolean>;
		onAddQuote?: (path: string, text: string, page: number) => Promise<boolean>;
		/** 확인을 받은 뒤 Obsidian의 삭제한 파일 설정에 따라 책 노트를 지운다. 책 노트가 사라지면 책장이 패널을 닫는다. */
		onDeleteBook?: (book: ShelfBook) => Promise<void>;
	}
</script>

<script lang="ts">
	import {
		canApplyReadingAction,
		canRate,
		formatReadingRecord,
		type ReadingRecord,
		type ReadingStatus,
	} from "../core/armarium";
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
		onSaveRating,
		onSaveReview,
		onAddQuote,
		onDeleteBook,
	}: Props = $props();

	/** 지금 독서 상태에서 쓸 수 있는 명령만 버튼으로 보여 준다. 날짜는 핵심 모듈이 명령에 맞춰 바꾼다. */
	const actions = $derived(
		(Object.keys(READING_ACTION_LABELS) as ReadingAction[]).filter((action) =>
			canApplyReadingAction(book.status, action),
		),
	);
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
	 * 화면에 이미 보이는 "책 상세", "리뷰" 같은 이름이 패널 위 어디서나 다시 떠오른다.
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
</script>

<aside class="armarium-book-detail" class:below-shelf={placement === "below-shelf"} aria-labelledby="{id}-title">
	<!-- 어떤 책인지를 먼저 보여 준다. 저자와 번역자는 라벨 칸 대신 제목 아래에 지음, 옮김을 붙여 쓴다. -->
	<header class="armarium-book-detail-head">
		<h3 class="armarium-book-detail-title" id="{id}-title">{book.title}</h3>
		{#if book.authors}<p class="armarium-book-detail-byline">{book.authors.join(", ")} 지음</p>{/if}
		{#if book.translators}<p class="armarium-book-detail-byline armarium-book-detail-secondary">
				{book.translators.join(", ")} 옮김
			</p>{/if}
		{#if book.originalTitle}<p class="armarium-book-detail-original">원제 {book.originalTitle}</p>{/if}
	</header>
	<dl class="armarium-book-detail-group">
		<dt>독서 상태</dt>
		<dd>{STATUS_LABELS[book.status]}</dd>
		<!-- 책장은 책등과 표지를 가리지 않도록 진행률을 그리지 않고 상세 패널에서만 보여 준다. -->
		{#if book.progress !== undefined}
			<dt>진행률</dt>
			<dd class="armarium-book-detail-progress">
				<progress max="1" value={book.progress}></progress>
				<span>{progressLabel(book.progress)}</span>
			</dd>
		{/if}
		{#if book.readings.length > 0}
			<dt>독서 기록</dt>
			<dd class="armarium-book-detail-wide">
				<ol class="armarium-book-detail-readings">
					{#each book.readings as record, index (index)}<li>{recordText(record)}</li>{/each}
				</ol>
			</dd>
		{/if}
		<!-- 평점은 다 읽음이나 중단인 책에만 매긴다. 다시 읽는 중인 책의 이전 평점은 보여 주기만 한다. -->
		{#if canRate(book.status) || book.rating !== undefined}
			<dt>평점</dt>
			<dd>
				<RatingStars
					rating={book.rating}
					onSave={canRate(book.status) && onSaveRating ? (rating) => onSaveRating(book.path, rating) : undefined}
				/>
			</dd>
		{/if}
	</dl>
	<dl class="armarium-book-detail-group">
		<dt>카테고리</dt>
		<dd>{book.category ?? "미분류"}</dd>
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
			<h4 id="{id}-review">리뷰</h4>
			<ReviewEditor
				labelId="{id}-review"
				path={book.path}
				review={book.review}
				{drafts}
				onSave={onSaveReview && ((review) => onSaveReview(book.path, review))}
			/>
		</section>
		<section class="armarium-book-detail-section">
			<h4 id="{id}-quotes">인용문</h4>
			<QuoteSection
				labelId="{id}-quotes"
				path={book.path}
				quotes={book.quotes}
				{drafts}
				onAdd={onAddQuote && ((text, page) => onAddQuote(book.path, text, page))}
			/>
		</section>
	{/key}
	<div class="armarium-book-detail-actions">
		{#each actions as action (action)}
			<button type="button" {disabled} onclick={() => apply(action)}>{READING_ACTION_LABELS[action]}</button>
		{/each}
		<button type="button" class="mod-cta" onclick={() => onOpenNote?.(book.path)}>책 노트 열기</button>
	</div>
	<!-- 되돌리기 어려운 삭제는 자주 쓰는 버튼과 떨어뜨려 맨 아래에 조용하게 둔다. -->
	<button type="button" class="armarium-book-detail-delete" disabled={deleting} onclick={deleteBook}>책 삭제</button>
</aside>

<style>
	/*
	 * 바깥 폭이 detailPlacement가 쓰는 DETAIL_PANEL_WIDTH_PX와 같도록 여백과 테두리를 폭 안에 넣는다. Obsidian은
	 * 모든 요소에 border-box를 쓰지만, 그 규칙이 없는 곳에서는 여백과 테두리만큼 패널이 넓어져 선반 영역이 좁아진다.
	 * 묶음 사이는 구분선과 넓은 간격으로, 묶음 안은 좁은 간격으로 나눈다.
	 */
	.armarium-book-detail {
		box-sizing: border-box;
		flex: 0 0 var(--detail-width);
		align-self: flex-start;
		display: flex;
		flex-direction: column;
		/* 책장 옆에서는 화면 높이를 넘는 내용을 패널 안에서 세로로만 스크롤한다. */
		max-height: 100%;
		overflow: hidden auto;
		padding: var(--size-4-4);
		border-left: 1px solid var(--background-modifier-border);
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
		border-left: none;
	}
	.armarium-book-detail > * + * {
		margin-top: var(--size-4-4);
		padding-top: var(--size-4-4);
		border-top: 1px solid var(--background-modifier-border);
	}
	.armarium-book-detail-head p {
		margin: var(--size-4-1) 0 0;
	}
	.armarium-book-detail-title {
		margin: 0 0 var(--size-4-2);
		font-size: var(--font-ui-large);
		font-weight: var(--font-semibold);
		line-height: 1.3;
		text-wrap: balance;
	}
	/* 번역자와 원제는 저자보다 한 단계 작고 흐리게 둔다. */
	.armarium-book-detail-secondary,
	.armarium-book-detail-original {
		color: var(--text-muted);
		font-size: var(--font-ui-small);
	}
	/* 라벨 칸은 내용만큼, 값 칸은 남은 폭만큼 쓴다. 값 칸이 내용 폭보다 좁아질 수 있어야 패널이 가로로 넘치지 않는다. */
	.armarium-book-detail-group {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: baseline;
		gap: var(--size-4-2) var(--size-4-3);
		margin-bottom: 0;
	}
	dt {
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		white-space: nowrap;
	}
	dd {
		margin: 0;
	}
	.armarium-book-detail-progress {
		display: flex;
		align-items: center;
		gap: var(--size-4-2);
		align-self: center;
	}
	.armarium-book-detail-progress progress {
		flex: 1 1 auto;
		min-width: 0;
	}
	.armarium-book-detail-progress span {
		flex: none;
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		font-variant-numeric: tabular-nums;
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
		font-size: var(--font-ui-small);
	}
	.armarium-book-detail-readings {
		margin: 0;
		padding-left: 1.2em;
		font-size: var(--font-ui-small);
		font-variant-numeric: tabular-nums;
		/* 날짜 중간에서 끊지 않고 물결표 앞뒤 공백에서만 줄을 바꾼다. */
		overflow-wrap: normal;
	}
	/* 독서 기록은 날짜 범위가 한 줄에 들어가도록 라벨 아래에 패널 폭 전체로 놓는다. 하이픈 뒤에서 날짜가 끊기지 않는다. */
	.armarium-book-detail-wide {
		grid-column: 1 / -1;
		margin-top: calc(-1 * var(--size-4-1));
	}
	/* 절 제목은 라벨과 같은 크기와 색이지만 굵기로 묶음의 시작을 알린다. */
	.armarium-book-detail-section h4 {
		margin: 0 0 var(--size-4-2);
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		font-weight: var(--font-semibold);
	}
	.armarium-book-detail-actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--size-4-2);
	}
	/* 독서 상태 버튼은 두 개씩 같은 폭으로 놓고, 혼자 남은 버튼과 책 노트 열기는 한 줄을 다 쓴다. */
	.armarium-book-detail-actions button {
		flex: 1 1 calc(50% - var(--size-4-1));
	}
	.armarium-book-detail-actions .mod-cta {
		flex-basis: 100%;
	}
	/* 맨 아래의 삭제 버튼은 구분선 없이 오른쪽에 빨간 글자로만 둔다. */
	.armarium-book-detail > .armarium-book-detail-delete {
		align-self: flex-end;
		margin-top: var(--size-4-2);
		padding: var(--size-4-1) var(--size-4-2);
		border: none;
		background: none;
		box-shadow: none;
		color: var(--text-error);
		font-size: var(--font-ui-small);
	}
	/* Obsidian의 --background-modifier-error-hover는 불투명한 빨강이라 빨간 글자가 묻힌다. 같은 빨강을 옅게 깐다. */
	.armarium-book-detail > .armarium-book-detail-delete:hover:not(:disabled) {
		background: rgba(var(--color-red-rgb), 0.1);
	}
	/* 위에서 지운 그림자가 Obsidian 버튼의 초점 표시라서 키보드 초점은 테두리로 다시 그린다. */
	.armarium-book-detail > .armarium-book-detail-delete:focus-visible {
		outline: 2px solid var(--text-error);
		outline-offset: 1px;
	}
</style>
