<script lang="ts">
	import { canApplyReadingAction, type ReadingAction, type ReadingRecord, type ShelfBook } from "../core/armarium";
	import { READING_ACTION_LABELS, STATUS_LABELS } from "./status-labels";

	interface Props {
		book: ShelfBook;
		onReadingAction?: (action: ReadingAction) => Promise<void>;
		onOpenNote?: () => void;
	}

	let { book, onReadingAction, onOpenNote }: Props = $props();

	/** 지금 독서 상태에서 쓸 수 있는 명령만 버튼으로 보여 준다. 날짜는 핵심 모듈이 명령에 맞춰 바꾼다. */
	const actions = $derived(
		(Object.keys(READING_ACTION_LABELS) as ReadingAction[]).filter((action) =>
			canApplyReadingAction(book.status, action),
		),
	);
	let applying = $state(false);

	function recordText(record: ReadingRecord): string {
		if (!record.startDate && !record.endDate) return "날짜 없음";
		return `${record.startDate ?? ""} ~ ${record.endDate ?? ""}`.trim();
	}

	async function apply(action: ReadingAction) {
		applying = true;
		try {
			await onReadingAction?.(action);
		} finally {
			applying = false;
		}
	}
</script>

<aside class="armarium-book-detail" aria-label="책 상세">
	<h3 class="armarium-book-detail-title">{book.title}</h3>
	<dl>
		{#if book.authors}
			<dt>저자</dt>
			<dd>{book.authors.join(", ")}</dd>
		{/if}
		{#if book.translators}
			<dt>번역자</dt>
			<dd>{book.translators.join(", ")}</dd>
		{/if}
		{#if book.originalTitle}
			<dt>원제</dt>
			<dd>{book.originalTitle}</dd>
		{/if}
		<dt>카테고리</dt>
		<dd>{book.category ?? "미분류"}</dd>
		{#if book.tags}
			<dt>태그</dt>
			<dd class="armarium-book-detail-tags">
				{#each book.tags as tag (tag)}<span class="armarium-book-detail-tag">#{tag}</span>{/each}
			</dd>
		{/if}
		<dt>독서 상태</dt>
		<dd>{STATUS_LABELS[book.status]}</dd>
		{#if book.readings.length > 0}
			<dt>독서 기록</dt>
			<dd>
				<ol class="armarium-book-detail-readings">
					{#each book.readings as record, index (index)}<li>{recordText(record)}</li>{/each}
				</ol>
			</dd>
		{/if}
	</dl>
	<div class="armarium-book-detail-buttons">
		{#each actions as action (action)}
			<button type="button" disabled={applying} onclick={() => apply(action)}>{READING_ACTION_LABELS[action]}</button>
		{/each}
		<button type="button" class="mod-cta" onclick={() => onOpenNote?.()}>책 노트 열기</button>
	</div>
</aside>

<style>
	.armarium-book-detail {
		flex: 0 0 280px;
		align-self: flex-start;
		padding: var(--size-4-4);
		border-left: 1px solid var(--background-modifier-border);
	}
	.armarium-book-detail-title {
		margin: 0 0 var(--size-4-3);
	}
	dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--size-4-2) var(--size-4-3);
		margin: 0 0 var(--size-4-4);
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
		gap: var(--size-4-2);
	}
	.armarium-book-detail-tag {
		color: var(--text-muted);
	}
	.armarium-book-detail-readings {
		margin: 0;
		padding-left: 1.2em;
	}
	.armarium-book-detail-readings li {
		white-space: nowrap;
	}
	.armarium-book-detail-buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--size-4-2);
	}
</style>
