<script lang="ts">
	import type { ReadingInput, ReadingStatus } from "../core/armarium";
	import type { BookCandidate } from "../core/metadata-source";
	import ReadingFields from "./ReadingFields.svelte";

	interface Props {
		onSearch: (query: string) => Promise<BookCandidate[]>;
		onRegister: (candidate: BookCandidate, reading: ReadingInput) => Promise<void>;
		onCancel: () => void;
	}

	let { onSearch, onRegister, onCancel }: Props = $props();

	let query = $state("");
	let results = $state<BookCandidate[] | null>(null);
	let selected = $state<BookCandidate | null>(null);
	let status = $state<ReadingStatus>("want-to-read");
	let startDate = $state("");
	let endDate = $state("");
	let busy = $state(false);

	async function search(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		try {
			results = await onSearch(query);
			selected = null;
		} finally {
			busy = false;
		}
	}

	async function register(event: SubmitEvent) {
		event.preventDefault();
		if (!selected) return;
		busy = true;
		try {
			await onRegister(selected, { status, startDate, endDate });
		} finally {
			busy = false;
		}
	}
</script>

{#if selected}
	<form class="armarium-search" onsubmit={register}>
		{@render candidate(selected)}
		<ReadingFields bind:status bind:startDate bind:endDate />
		<div class="armarium-search-buttons">
			<button type="button" onclick={() => (selected = null)}>뒤로</button>
			<button type="submit" class="mod-cta" disabled={busy}>등록</button>
		</div>
	</form>
{:else}
	<form class="armarium-search" onsubmit={search}>
		<div class="armarium-search-query">
			<input type="search" bind:value={query} placeholder="제목이나 ISBN" required />
			<button type="submit" class="mod-cta" disabled={busy}>검색</button>
		</div>
		{#if results !== null}
			{#if results.length === 0}
				<p class="armarium-search-empty">검색 결과가 없습니다.</p>
			{:else}
				<ul class="armarium-search-results">
					{#each results as result (`${result.source}:${result.sourceId}`)}
						<li>
							<button type="button" onclick={() => (selected = result)}>{@render candidate(result)}</button>
						</li>
					{/each}
				</ul>
			{/if}
		{/if}
		<div class="armarium-search-buttons">
			<button type="button" onclick={onCancel}>취소</button>
		</div>
	</form>
{/if}

{#snippet candidate(book: BookCandidate)}
	<div class="armarium-candidate">
		{#if book.coverUrl}
			<img src={book.coverUrl} alt="" loading="lazy" />
		{:else}
			<div class="armarium-candidate-nocover"></div>
		{/if}
		<div>
			<div class="armarium-candidate-title">{book.title}</div>
			<div class="armarium-candidate-meta">{book.authors.join(", ")}</div>
			<div class="armarium-candidate-meta">{[book.publisher, book.publishedDate].filter(Boolean).join(", ")}</div>
		</div>
	</div>
{/snippet}

<style>
	.armarium-search {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-3);
	}
	.armarium-search-query {
		display: flex;
		gap: var(--size-4-2);
	}
	.armarium-search-query input {
		flex: 1;
	}
	.armarium-search-results {
		list-style: none;
		margin: 0;
		padding: 0;
		max-height: 60vh;
		overflow-y: auto;
	}
	.armarium-search-results button {
		width: 100%;
		height: auto;
		padding: var(--size-4-2);
		justify-content: flex-start;
		text-align: left;
		background: none;
		box-shadow: none;
	}
	.armarium-search-results button:hover {
		background: var(--background-modifier-hover);
	}
	.armarium-candidate {
		display: flex;
		gap: var(--size-4-3);
		align-items: flex-start;
	}
	.armarium-candidate img,
	.armarium-candidate-nocover {
		width: 48px;
		height: 70px;
		flex-shrink: 0;
		object-fit: cover;
		background: var(--background-modifier-border);
	}
	.armarium-candidate-title {
		font-weight: var(--font-semibold);
		white-space: normal;
	}
	.armarium-candidate-meta {
		color: var(--text-muted);
		font-size: var(--font-ui-small);
		white-space: normal;
	}
	.armarium-search-empty {
		color: var(--text-muted);
	}
	.armarium-search-buttons {
		display: flex;
		justify-content: flex-end;
		gap: var(--size-4-2);
	}
</style>
