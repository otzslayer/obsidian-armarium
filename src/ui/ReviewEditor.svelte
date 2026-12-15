<script lang="ts">
	import type { DetailDrafts } from "./detail-drafts";
	import { whileBusy } from "./while-busy";

	interface Props {
		/** 입력란의 이름이 될 보이는 제목의 id. aria-label은 Obsidian이 툴팁으로 띄운다. */
		labelId: string;
		/** 리뷰를 쓰는 책의 경로. 초안을 이 경로로 기억한다. */
		path: string;
		review?: string;
		drafts: DetailDrafts;
		/** 저장했으면 true를 돌려준다. */
		onSave?: (review: string) => Promise<boolean>;
	}

	let { labelId, path, review, drafts, onSave }: Props = $props();

	// 패널이 책마다 새로 만들므로 처음 받은 리뷰로 채운다. 책장이 다시 그려져도 쓰는 중인 글은 덮지 않고,
	// 좁은 화면에서 패널을 다시 그려도 책장이 기억한 초안으로 되살린다.
	// svelte-ignore state_referenced_locally
	let draft = $state(drafts.review(path, review));
	let saving = $state(false);
	const changed = $derived(draft.trim() !== (review ?? ""));

	function type(text: string) {
		draft = text;
		drafts.keepReview(path, text, review);
	}

	async function save() {
		await whileBusy(
			(busy) => (saving = busy),
			() => drafts.saveReview(path, async () => (await onSave?.(draft)) ?? false),
		);
	}
</script>

<div class="armarium-review">
	<textarea
		rows="4"
		placeholder="이 책의 리뷰"
		aria-labelledby={labelId}
		bind:value={() => draft, type}
		readonly={!onSave}></textarea>
	{#if onSave}
		<button type="button" disabled={saving || !changed} onclick={save}>리뷰 저장</button>
	{/if}
</div>

<style>
	.armarium-review {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: var(--size-4-2);
	}
	/* 여백과 테두리를 폭 안에 넣어야 width: 100%가 상세 패널 밖으로 넘치지 않는다. */
	textarea {
		box-sizing: border-box;
		width: 100%;
		resize: vertical;
	}
</style>
