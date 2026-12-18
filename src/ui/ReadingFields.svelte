<script lang="ts">
	import { hasReadingDates, type ReadingStatus } from "../core/armarium";
	import { STATUS_LABELS } from "./status-labels";

	interface Props {
		status: ReadingStatus;
		startDate: string;
		endDate: string;
	}

	let { status = $bindable(), startDate = $bindable(), endDate = $bindable() }: Props = $props();

	const STATUS_OPTIONS = (["want-to-read", "purchased", "reading", "finished"] as const).map((value) => ({
		value,
		label: STATUS_LABELS[value],
	}));

	const showDates = $derived(hasReadingDates(status));
</script>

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

<style>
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
</style>
