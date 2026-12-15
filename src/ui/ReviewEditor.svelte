<script lang="ts">
	import { tick } from "svelte";
	import type { DetailDrafts } from "./detail-drafts";
	import Icon from "./Icon.svelte";
	import { whileBusy } from "./while-busy";

	interface Props {
		/** 절 제목의 id. 입력란의 이름으로 쓴다. aria-label은 Obsidian이 툴팁으로 띄운다. */
		labelId: string;
		/** 리뷰를 쓰는 책의 경로. 초안을 이 경로로 기억한다. */
		path: string;
		review?: string;
		drafts: DetailDrafts;
		/** 저장했으면 true를 돌려준다. 없으면 리뷰를 보여 주기만 한다. */
		onSave?: (review: string) => Promise<boolean>;
	}

	let { labelId, path, review, drafts, onSave }: Props = $props();

	// 패널이 책마다 새로 만들므로 처음 받은 리뷰로 채운다. 책장이 다시 그려져도 쓰는 중인 글은 덮지 않고,
	// 좁은 화면에서 패널을 다시 그려도 책장이 기억한 초안으로 되살린다. 초안이 남았으면 입력란을 연 채로 그린다.
	// svelte-ignore state_referenced_locally
	let draft = $state(drafts.review(path, review));
	// svelte-ignore state_referenced_locally
	let editing = $state(drafts.hasReview(path));
	let saving = $state(false);
	/** 사용자가 버튼으로 입력란을 열었는지. 이때만 입력란에 초점을 옮긴다. */
	let openedByUser = $state(false);
	/**
	 * 방금 저장한 리뷰. 책장은 책 노트의 modify 이벤트를 받아 조금 늦게 다시 그려지므로, 새 리뷰를 받을 때까지
	 * 이 글을 보여 줘 저장 직후 이전 리뷰가 잠깐 보이지 않게 한다.
	 */
	let justSaved = $state<string | undefined>();
	const shown = $derived(justSaved ?? review ?? "");
	const changed = $derived(draft.trim() !== (review ?? ""));

	// 새 리뷰를 받으면 방금 저장한 글 대신 받은 리뷰를 보여 준다.
	$effect(() => {
		void review;
		justSaved = undefined;
	});

	let root = $state<HTMLElement | undefined>();

	/**
	 * 입력란을 닫는다. 초점이 있던 입력란이 사라지면 초점이 패널 밖으로 빠져 Esc로 책을 돌려놓지 못하므로,
	 * 다시 나타난 연필 버튼이나 리뷰 쓰기 버튼으로 초점을 옮긴다.
	 */
	async function close() {
		editing = false;
		await tick();
		root?.querySelector<HTMLButtonElement>("button")?.focus();
	}

	function type(text: string) {
		draft = text;
		drafts.keepReview(path, text, review);
	}

	function edit() {
		draft = drafts.review(path, shown || undefined);
		editing = true;
	}

	/** 쓰던 글을 버리고 저장된 리뷰로 돌아간다. */
	async function cancel() {
		type(review ?? "");
		await close();
	}

	async function save() {
		const text = draft.trim();
		const saved = await whileBusy(
			(busy) => (saving = busy),
			() => drafts.saveReview(path, async () => (await onSave?.(draft)) ?? false),
		);
		if (saved) {
			justSaved = text;
			await close();
		}
	}

	/** 입력란을 열면 바로 쓸 수 있도록 초점을 옮긴다. 패널을 다시 그릴 때 초안으로 열린 입력란은 초점을 뺏지 않는다. */
	function focusOnOpen(node: HTMLTextAreaElement, focus: boolean) {
		if (focus) node.focus();
	}
</script>

<div class="armarium-review" bind:this={root}>
	<div class="armarium-section-head">
		<h4 id={labelId}>리뷰</h4>
		{#if onSave && !editing && shown}
			<button
				type="button"
				class="clickable-icon armarium-icon-button"
				aria-label="리뷰 고치기"
				onclick={() => ((openedByUser = true), edit())}
			>
				<Icon name="pencil" />
			</button>
		{/if}
	</div>
	{#if editing}
		<textarea
			rows="4"
			placeholder="이 책의 리뷰"
			aria-labelledby={labelId}
			bind:value={() => draft, type}
			use:focusOnOpen={openedByUser}></textarea>
		<div class="armarium-edit-row">
			{#if changed}<span class="armarium-edit-hint">저장하지 않음</span>{/if}
			<button type="button" class="armarium-quiet-button" onclick={cancel}>취소</button>
			<button type="button" class="mod-cta" disabled={saving || !changed} onclick={save}>저장</button>
		</div>
	{:else if shown}
		<p class="armarium-review-text">{shown}</p>
	{:else if onSave}
		<button type="button" class="armarium-placeholder" onclick={() => ((openedByUser = true), edit())}>
			리뷰 쓰기
		</button>
	{:else}
		<p class="armarium-empty">아직 리뷰가 없습니다.</p>
	{/if}
</div>

<style>
	.armarium-review {
		display: flex;
		flex-direction: column;
	}
	.armarium-review-text {
		margin: 0;
		white-space: pre-wrap;
	}
	/* 여백과 테두리를 폭 안에 넣어야 width: 100%가 상세 패널 밖으로 넘치지 않는다. */
	textarea {
		box-sizing: border-box;
		width: 100%;
		resize: vertical;
	}
</style>
