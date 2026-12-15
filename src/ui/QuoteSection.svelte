<script lang="ts">
	import { tick } from "svelte";
	import { PAGE, type Quote } from "../core/armarium";
	import type { DetailDrafts } from "./detail-drafts";
	import Icon from "./Icon.svelte";
	import { whileBusy } from "./while-busy";

	interface Props {
		/** 절 제목의 id. 입력란의 이름으로 쓴다. aria-label은 Obsidian이 툴팁으로 띄운다. */
		labelId: string;
		/** 인용문을 옮겨 적는 책의 경로. 초안을 이 경로로 기억한다. */
		path: string;
		quotes?: Quote[];
		drafts: DetailDrafts;
		/** 추가했으면 true를 돌려준다. 없으면 목록만 보여 준다. */
		onAdd?: (text: string, page: number) => Promise<boolean>;
	}

	let { labelId, path, quotes = [], drafts, onAdd }: Props = $props();

	// 좁은 화면에서 패널을 다시 그려도 책장이 기억한 초안으로 되살리고, 초안이 남았으면 입력란을 연 채로 그린다.
	// svelte-ignore state_referenced_locally
	const initial = drafts.quote(path);
	let text = $state(initial.text);
	let page = $state(initial.page);
	// svelte-ignore state_referenced_locally
	let open = $state(drafts.hasQuote(path));
	/** 사용자가 버튼으로 입력란을 열었는지. 이때만 입력란에 초점을 옮긴다. */
	let openedByUser = $state(false);
	let adding = $state(false);
	/**
	 * 방금 추가한 인용문. 책장은 책 노트의 modify 이벤트를 받아 조금 늦게 다시 그려지므로, 새 목록을 받을 때까지
	 * 목록 끝에 붙여 보여 줘 추가 직후 빈 목록이나 이전 목록이 잠깐 보이지 않게 한다.
	 */
	let justAdded = $state<Quote[]>([]);
	const shown = $derived([...quotes, ...justAdded]);

	// 새 목록을 받으면 방금 추가한 인용문 대신 받은 목록을 보여 준다.
	$effect(() => {
		void quotes;
		justAdded = [];
	});

	function keep() {
		drafts.keepQuote(path, { text, page });
	}

	function openForm() {
		openedByUser = true;
		open = true;
	}

	let root = $state<HTMLElement | undefined>();

	/**
	 * 입력란을 닫는다. 초점이 있던 입력란이 사라지면 초점이 패널 밖으로 빠져 Esc로 책을 돌려놓지 못하므로,
	 * 다시 나타난 인용문 추가 버튼으로 초점을 옮긴다.
	 */
	async function close() {
		open = false;
		await tick();
		root?.querySelector<HTMLButtonElement>(".armarium-section-head button")?.focus();
	}

	/** 쓰던 인용문을 버리고 입력란을 닫는다. */
	async function cancel() {
		text = "";
		page = null;
		keep();
		await close();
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
		// 저장소의 초안은 addQuote가 비웠으므로 입력란만 비우고 닫는다.
		if (added) {
			justAdded = [...justAdded, { text: quote.text.trim(), page: quote.page }];
			text = "";
			page = null;
			await close();
		}
	}

	function focusOnOpen(node: HTMLTextAreaElement, focus: boolean) {
		if (focus) node.focus();
	}
</script>

<div class="armarium-quotes" bind:this={root}>
	<div class="armarium-section-head">
		<h4 id={labelId}>
			인용문{#if shown.length > 0}<span class="armarium-quote-count">{shown.length}</span>{/if}
		</h4>
		{#if onAdd && !open}
			<button type="button" class="clickable-icon armarium-icon-button" aria-label="인용문 추가" onclick={openForm}>
				<Icon name="plus" />
			</button>
		{/if}
	</div>
	{#if open}
		<form onsubmit={add}>
			<textarea
				rows="3"
				placeholder="옮겨 적을 문장"
				aria-labelledby={labelId}
				bind:value={() => text, (value) => ((text = value), keep())}
				use:focusOnOpen={openedByUser}
				required></textarea>
			<div class="armarium-edit-row">
				<label class="armarium-quote-page-input">
					쪽
					<input
						type="number"
						min={PAGE.min}
						step={PAGE.step}
						bind:value={() => page, (value) => ((page = value), keep())}
						required
					/>
				</label>
				<button type="button" class="armarium-quiet-button" onclick={cancel}>취소</button>
				<button type="submit" class="mod-cta" disabled={adding || page === null || !text.trim()}>추가</button>
			</div>
		</form>
	{/if}
	{#if shown.length > 0}
		<ul>
			{#each shown as quote, index (index)}
				<li>
					<blockquote>{quote.text}</blockquote>
					{#if quote.page !== undefined}<span class="armarium-quote-page">p. {quote.page}</span>{/if}
				</li>
			{/each}
		</ul>
	{:else if onAdd && !open}
		<button type="button" class="armarium-placeholder" onclick={openForm}>옮겨 적을 문장 추가</button>
	{:else if !onAdd}
		<p class="armarium-empty">아직 인용문이 없습니다.</p>
	{/if}
</div>

<style>
	.armarium-quotes {
		display: flex;
		flex-direction: column;
	}
	.armarium-quote-count {
		margin-left: var(--size-4-2);
		font-weight: normal;
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	/* 쪽수는 인용문 오른쪽 위에 작게 붙여 목록 높이를 줄인다. */
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: baseline;
		gap: var(--size-4-2);
	}
	blockquote {
		margin: 0;
		padding-left: var(--size-4-2);
		border-left: 2px solid var(--background-modifier-border);
		white-space: pre-wrap;
	}
	.armarium-quote-page {
		color: var(--text-muted);
		font-size: var(--font-ui-smaller);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	form {
		display: flex;
		flex-direction: column;
		margin-bottom: var(--size-4-3);
	}
	/* 여백과 테두리를 폭 안에 넣어야 width: 100%가 상세 패널 밖으로 넘치지 않는다. */
	textarea {
		box-sizing: border-box;
		width: 100%;
		resize: vertical;
	}
	/* 쪽 라벨은 상세 패널의 다른 라벨과 같은 크기와 색을 쓰고, 버튼을 오른쪽으로 민다. */
	.armarium-quote-page-input {
		display: flex;
		align-items: center;
		gap: var(--size-4-2);
		margin-right: auto;
		color: var(--text-muted);
		font-size: var(--font-ui-small);
	}
	input {
		width: 4.5em;
	}
</style>
