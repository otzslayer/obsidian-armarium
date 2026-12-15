<script lang="ts">
	import { PAGE, type Quote } from "../core/armarium";
	import { whileBusy } from "./while-busy";

	interface Props {
		quotes?: Quote[];
		/** 추가했으면 true를 돌려준다. 없으면 목록만 보여 준다. */
		onAdd?: (text: string, page: number) => Promise<boolean>;
	}

	let { quotes = [], onAdd }: Props = $props();

	let text = $state("");
	let page = $state<number | null>(null);
	let adding = $state(false);

	async function add(event: SubmitEvent) {
		event.preventDefault();
		// 쪽수가 없는 인용문은 추가하지 않는다. 쪽수 규칙은 핵심 모듈이 다시 확인한다.
		if (page === null || !text.trim()) return;
		const quote = { text, page };
		const added = await whileBusy(
			(busy) => (adding = busy),
			async () => onAdd?.(quote.text, quote.page),
		);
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
			<textarea rows="3" placeholder="옮겨 적을 문장" aria-label="인용문" bind:value={text} required></textarea>
			<div class="armarium-quote-add">
				<label>
					쪽
					<input type="number" min={PAGE.min} step={PAGE.step} bind:value={page} required />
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
	textarea {
		width: 100%;
		resize: vertical;
	}
	.armarium-quote-add {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--size-4-2);
	}
	label {
		display: flex;
		align-items: center;
		gap: var(--size-4-1);
	}
	input {
		width: 5em;
	}
</style>
