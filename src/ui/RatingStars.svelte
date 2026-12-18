<script lang="ts">
	import { RATING } from "../core/armarium";
	import { whileBusy } from "./while-busy";

	interface Props {
		rating?: number;
		/** 없으면 별을 보여 주기만 한다. undefined를 넘기면 평점을 지운다. 저장했으면 true를 돌려준다. */
		onSave?: (rating: number | undefined) => Promise<boolean>;
	}

	let { rating, onSave }: Props = $props();

	/** 별 하나가 1점이고 별의 왼쪽 절반과 오른쪽 절반이 평점 단위 하나씩이다. */
	const stars = Array.from({ length: Math.round(RATING.max) }, (_, index) => index + 1);
	const halves = Array.from({ length: Math.round(1 / RATING.step) }, (_, index) => (index + 1) * RATING.step);
	/** 별 묶음의 이름. aria-label은 Obsidian이 별 사이에서도 툴팁으로 띄우므로 숨긴 글로 붙인다. 별 버튼의 "N점"은 남긴다. */
	const labelId = $props.id();
	let hovered = $state<number | undefined>();
	let saving = $state(false);
	const shown = $derived(hovered ?? rating ?? 0);

	/** 별 하나가 채워진 비율. */
	function fill(star: number): number {
		return Math.max(0, Math.min(1, shown - (star - 1)));
	}

	async function save(value: number | undefined) {
		await whileBusy(
			(busy) => {
				saving = busy;
				// 저장이 끝나면 성공하든 실패하든 별을 가리키던 자리 대신 저장된 평점을 보여 준다.
				if (!busy) hovered = undefined;
			},
			async () => onSave?.(value),
		);
	}
</script>

<span class="armarium-rating">
	<span id={labelId} hidden>평점 {rating ?? "없음"}</span>
	<span class="armarium-rating-stars" role={onSave ? "group" : "img"} aria-labelledby={labelId}>
		{#each stars as star (star)}
			<span class="armarium-rating-star" style="--fill: {fill(star)}">
				{#if onSave}
					{#each halves as half (half)}
						{@const value = star - 1 + half}
						<button
							type="button"
							class="armarium-rating-half"
							style:left={`${(half - RATING.step) * 100}%`}
							style:width={`${RATING.step * 100}%`}
							aria-label={`${value}점`}
							aria-pressed={rating === value}
							disabled={saving}
							onmouseenter={() => (hovered = value)}
							onmouseleave={() => (hovered = undefined)}
							onclick={() => save(value)}
						></button>
					{/each}
				{/if}
			</span>
		{/each}
	</span>
	{#if rating !== undefined}
		<span class="armarium-rating-value">{rating.toFixed(1)}</span>
		{#if onSave}
			<!-- 조용한 버튼 모양은 상세 패널이 정한다. -->
			<button
				type="button"
				class="armarium-quiet-button armarium-rating-clear"
				disabled={saving}
				onclick={() => save(undefined)}
			>
				지우기
			</button>
		{/if}
	{/if}
</span>

<style>
	/* 좁은 상세 패널에서는 지우기 버튼이 별 아래로 내려가 패널을 가로로 넘치지 않는다. */
	.armarium-rating {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--size-4-2);
	}
	.armarium-rating-stars {
		display: inline-flex;
	}
	/* 빈 별 위에 채운 별을 --fill 비율만큼 잘라 겹친다. */
	.armarium-rating-star {
		position: relative;
		display: inline-flex;
		font-size: 1.25em;
		line-height: 1;
	}
	.armarium-rating-star::before {
		content: "★";
		color: var(--background-modifier-border);
	}
	.armarium-rating-star::after {
		content: "★";
		position: absolute;
		inset: 0;
		color: var(--color-yellow);
		clip-path: inset(0 calc((1 - var(--fill)) * 100%) 0 0);
		pointer-events: none;
	}
	.armarium-rating-half {
		position: absolute;
		top: 0;
		bottom: 0;
		height: auto;
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
		opacity: 0;
		cursor: pointer;
	}
	.armarium-rating-half:focus-visible {
		opacity: 0.3;
		background: var(--interactive-accent);
	}
	.armarium-rating-value {
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}
	.armarium-rating-clear {
		font-size: var(--font-ui-smaller);
	}
	/*
	 * 손가락으로 0.5점을 골라 누를 수 있게 별을 키운다. 기본 폭 패널에서도 별 다섯 개가 한 줄에 들어가는 크기다.
	 * 보여 주기만 하는 평점은 누를 수 없으므로 그대로 둔다.
	 */
	@media (pointer: coarse) {
		[role="group"] .armarium-rating-star {
			justify-content: center;
			align-items: center;
			width: 40px;
			height: 44px;
			font-size: 36px;
		}
		[role="group"] .armarium-rating-star::after {
			inset: auto;
		}
		.armarium-rating-clear {
			min-height: 44px;
		}
	}
</style>
