<script lang="ts">
	import { whileBusy } from "./while-busy";

	interface Props {
		review?: string;
		/** 저장했으면 true를 돌려준다. */
		onSave?: (review: string) => Promise<boolean>;
	}

	let { review, onSave }: Props = $props();

	// 패널이 책마다 새로 만들므로 처음 받은 리뷰로 채운다. 책장이 다시 그려져도 쓰는 중인 글은 덮지 않는다.
	// svelte-ignore state_referenced_locally
	let draft = $state(review ?? "");
	let saving = $state(false);
	const changed = $derived(draft.trim() !== (review ?? ""));

	async function save() {
		await whileBusy(
			(busy) => (saving = busy),
			async () => onSave?.(draft),
		);
	}
</script>

<div class="armarium-review">
	<textarea rows="4" placeholder="이 책의 리뷰" aria-label="리뷰" bind:value={draft} readonly={!onSave}></textarea>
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
	textarea {
		width: 100%;
		resize: vertical;
	}
</style>
