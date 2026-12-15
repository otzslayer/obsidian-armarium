<script lang="ts">
	import { PAGE, type Quote } from "../core/armarium";
	import type { DetailDrafts } from "./detail-drafts";
	import { whileBusy } from "./while-busy";

	interface Props {
		/** 입력란의 이름이 될 보이는 제목의 id. aria-label은 Obsidian이 툴팁으로 띄운다. */
		labelId: string;
		/** 인용문을 옮겨 적는 책의 경로. 초안을 이 경로로 기억한다. */
		path: string;
		quotes?: Quote[];
		drafts: DetailDrafts;
		/** 추가했으면 true를 돌려준다. 없으면 목록만 보여 준다. */
		onAdd?: (text: string, page: number) => Promise<boolean>;
	}

	let { labelId, path, quotes = [], drafts, onAdd }: Props = $props();

	// 좁은 화면에서 패널을 다시 그려도 책장이 기억한 초안으로 되살린다.
	// svelte-ignore state_referenced_locally
	const initial = drafts.quote(path);
	let text = $state(initial.text);
	let page = $state(initial.page);
	let adding = $state(false);

	function keep() {
		drafts.keepQuote(path, { text, page });
	}

	async function add(event: SubmitEvent) {
		event.preventDefault();
		// 쪽수가 없는 인용문은 추가하지 않는다. 쪽수 규칙은 핵심 모듈이 다시 확인한다.
		if (page === null || !text.trim()) return;
		const quote = { text, page };
		const added = await whileBusy(
			(busy) => (adding = busy),
			() => drafts.addQuote(path, async () => (await onAdd?.(quote.text, quote.page)) ?? false),
		);
		// 저장소의 초안은 addQuote가 비웠으므로 입력란만 비운다.
		if (added) {
			text = "";
			page = null;
		}
	}
</script>

<div class="armarium-quotes">
	{#if quotes.length > 0}
		<ul>
			{#each quotes as quote, index (index)}
				<li>
					<blockquote>{quote.text}</blockquote>
					{#if quote.page !== undefined}<span class="armarium-quote-page">p. {quote.page}</span>{/if}
				</li>
			{/each}
		</ul>
	{/if}
	{#if onAdd}
		<form onsubmit={add}>
			<textarea
				rows="3"
				placeholder="옮겨 적을 문장"
				aria-labelledby={labelId}
				bind:value={() => text, (value) => ((text = value), keep())}
				required></textarea>
			<div class="armarium-quote-add">
				<label>
					쪽
					<input
						type="number"
						min={PAGE.min}
						step={PAGE.step}
						bind:value={() => page, (value) => ((page = value), keep())}
						required
					/>
				</label>
				<button type="submit" disabled={adding || page === null || !text.trim()}>인용문 추가</button>
			</div>
		</form>
	{/if}
</div>

<style>
	.armarium-quotes {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-3);
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	blockquote {
		margin: 0;
		padding-left: var(--size-4-2);
		border-left: 2px solid var(--background-modifier-border);
		white-space: pre-wrap;
	}
	.armarium-quote-page {
		display: block;
		padding-left: var(--size-4-2);
		color: var(--text-muted);
		font-size: var(--font-ui-smaller);
	}
	form {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-2);
	}
	/* 여백과 테두리를 폭 안에 넣어야 width: 100%가 상세 패널 밖으로 넘치지 않는다. */
	textarea {
		box-sizing: border-box;
		width: 100%;
		resize: vertical;
	}
	.armarium-quote-add {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--size-4-2);
	}
	/* 쪽 라벨은 상세 패널의 다른 라벨과 같은 크기와 색을 쓴다. */
	label {
		display: flex;
		align-items: center;
		gap: var(--size-4-2);
		color: var(--text-muted);
		font-size: var(--font-ui-small);
	}
	input {
		width: 5em;
	}
</style>
