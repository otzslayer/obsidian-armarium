<script lang="ts">
	import { hasReadingDates, type ManualBookInput, type ReadingStatus } from "../core/armarium";
	import { STATUS_LABELS } from "./status-labels";

	interface Props {
		onSubmit: (input: ManualBookInput) => Promise<void>;
		onCancel: () => void;
	}

	let { onSubmit, onCancel }: Props = $props();

	const STATUS_OPTIONS = (["want-to-read", "reading", "finished"] as const).map((value) => ({
		value,
		label: STATUS_LABELS[value],
	}));

	let title = $state("");
	let authors = $state("");
	let publisher = $state("");
	let publishedDate = $state("");
	let pages = $state<number | null>(null);
	let isbn = $state("");
	let status = $state<ReadingStatus>("want-to-read");
	let startDate = $state("");
	let endDate = $state("");
	let submitting = $state(false);

	const showDates = $derived(hasReadingDates(status));

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		submitting = true;
		try {
			await onSubmit({
				title: title.trim(),
				authors: authors
					.split(",")
					.map((a) => a.trim())
					.filter(Boolean),
				publisher: publisher.trim(),
				publishedDate: publishedDate.trim(),
				pages: pages ?? undefined,
				isbn: isbn.trim() || undefined,
				status,
				startDate: showDates ? startDate : undefined,
				endDate: showDates ? endDate : undefined,
			});
		} finally {
			submitting = false;
		}
	}
</script>

<form class="armarium-register" onsubmit={submit}>
	<label>제목 <input type="text" bind:value={title} required /></label>
	<label>저자 <input type="text" bind:value={authors} placeholder="여럿이면 쉼표로 구분" /></label>
	<label>출판사 <input type="text" bind:value={publisher} /></label>
	<label>출간일 <input type="text" bind:value={publishedDate} placeholder="YYYY-MM-DD" /></label>
	<label>쪽수 <input type="number" min="1" bind:value={pages} /></label>
	<label>ISBN (선택) <input type="text" bind:value={isbn} /></label>
	<label>
		독서 상태
		<select bind:value={status}>
			{#each STATUS_OPTIONS as option (option.value)}
				<option value={option.value}>{option.label}</option>
			{/each}
		</select>
	</label>
	{#if showDates}
		<label>시작일 <input type="date" bind:value={startDate} /></label>
		<label>종료일 <input type="date" bind:value={endDate} /></label>
	{/if}
	<div class="armarium-register-buttons">
		<button type="button" onclick={onCancel}>취소</button>
		<button type="submit" class="mod-cta" disabled={submitting}>등록</button>
	</div>
</form>

<style>
	.armarium-register {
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
	input,
	select {
		width: 60%;
	}
	.armarium-register-buttons {
		display: flex;
		justify-content: flex-end;
		gap: var(--size-4-2);
	}
</style>
