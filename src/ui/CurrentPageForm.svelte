<script lang="ts">
	import { PAGE } from "../core/armarium";

	interface Props {
		/** 책 노트에 이미 적힌 현재 쪽수. */
		currentPage?: number;
		/** 책의 쪽수. 알면 입력란 옆에 보여 준다. */
		pages?: number;
		onSubmit: (page: number) => Promise<void>;
		onCancel: () => void;
	}

	let { currentPage, pages, onSubmit, onCancel }: Props = $props();

	// 창을 여는 순간의 값으로 입력란을 채운다. 이후에는 사용자가 고친 값만 따른다.
	// svelte-ignore state_referenced_locally
	let page = $state<number | null>(currentPage ?? null);
	let submitting = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (page === null) return;
		submitting = true;
		try {
			await onSubmit(page);
		} finally {
			submitting = false;
		}
	}
</script>

<form class="armarium-current-page" onsubmit={submit}>
	<label>
		현재 쪽수
		<span>
			<!-- svelte-ignore a11y_autofocus -->
			<input type="number" min={PAGE.min} step={PAGE.step} max={pages} bind:value={page} required autofocus />
			{#if pages}<span class="armarium-pages">/ {pages}</span>{/if}
		</span>
	</label>
	<div class="armarium-current-page-buttons">
		<button type="button" onclick={onCancel}>취소</button>
		<button type="submit" class="mod-cta" disabled={submitting}>저장</button>
	</div>
</form>

<style>
	.armarium-current-page {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-3);
	}
	label {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--size-4-4);
	}
	input {
		width: 8em;
	}
	.armarium-pages {
		color: var(--text-muted);
	}
	.armarium-current-page-buttons {
		display: flex;
		justify-content: flex-end;
		gap: var(--size-4-2);
	}
</style>
