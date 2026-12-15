<script lang="ts">
	import type { Shelf } from "../core/armarium";
	import { STATUS_LABELS } from "./status-labels";

	let shelves = $state<Shelf[]>([]);

	/** 뷰가 책 노트 변화를 받을 때 부른다. 컴포넌트를 다시 마운트하지 않아 선반의 가로 스크롤 위치가 남는다. */
	export function setShelves(next: Shelf[]): void {
		shelves = next;
	}
</script>

<div class="armarium-bookshelf">
	{#each shelves as shelf (shelf.status)}
		<section class="armarium-shelf">
			<h3 class="armarium-shelf-label">{STATUS_LABELS[shelf.status]} <span>{shelf.books.length}</span></h3>
			<div class="armarium-shelf-row">
				{#each shelf.books as book (book.path)}
					<div class="armarium-book" title={book.title}>
						<div class="face spine"><span class="spine-title">{book.title}</span></div>
						<div class="face fore-edge"></div>
						<div class="face front-cover"></div>
						<div class="face back-cover"></div>
						<div class="face top"></div>
					</div>
				{:else}
					<p class="armarium-shelf-empty">책이 없습니다</p>
				{/each}
			</div>
		</section>
	{/each}
</div>

<style>
	.armarium-bookshelf {
		display: flex;
		flex-direction: column;
		gap: var(--size-4-6);
		padding: var(--size-4-4);
	}
	.armarium-shelf-label {
		margin: 0 0 var(--size-4-2);
	}
	.armarium-shelf-label span {
		color: var(--text-muted);
		font-weight: normal;
	}
	/* 책이 많으면 선반을 가로로 스크롤한다. 3D 상자가 잘리지 않도록 위아래 여백을 둔다. */
	.armarium-shelf-row {
		display: flex;
		align-items: flex-end;
		/* 상자를 rotateY(10deg)로 돌리면 표지 면이 옆으로 약 21px(120px × sin 10°) 튀어나오므로 그보다 넓게 띄운다. */
		gap: var(--size-4-6);
		min-height: 200px;
		padding: var(--size-4-4) var(--size-4-6) var(--size-4-2);
		overflow-x: auto;
		overflow-y: hidden;
		border-bottom: 6px solid var(--background-modifier-border);
	}
	.armarium-shelf-empty {
		align-self: center;
		color: var(--text-faint);
	}

	/*
	 * 면 다섯 개짜리 상자. x축이 두께, y축이 높이, z축이 표지 폭이고 책등이 화면 쪽(z+)을 본다.
	 * 각 책이 자기 perspective를 가져서 스크롤 위치와 관계없이 같은 모습으로 보인다.
	 */
	.armarium-book {
		--thickness: 28px;
		--height: 180px;
		--depth: 120px;
		--book-color: var(--color-accent);
		flex: none;
		position: relative;
		width: var(--thickness);
		height: var(--height);
		transform-style: preserve-3d;
		transform: perspective(800px) rotateX(-6deg) rotateY(10deg);
	}
	.face {
		position: absolute;
		box-sizing: border-box;
		background: var(--book-color);
	}
	.spine,
	.fore-edge {
		width: var(--thickness);
		height: var(--height);
	}
	.spine {
		display: flex;
		justify-content: center;
		padding: var(--size-4-2) 0;
		transform: translateZ(calc(var(--depth) / 2));
		color: var(--text-on-accent);
	}
	.spine-title {
		writing-mode: vertical-rl;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: var(--font-ui-smaller);
	}
	.fore-edge {
		transform: rotateY(180deg) translateZ(calc(var(--depth) / 2));
		background: var(--color-base-20);
	}
	.front-cover,
	.back-cover {
		left: calc((var(--thickness) - var(--depth)) / 2);
		width: var(--depth);
		height: var(--height);
		filter: brightness(0.8);
	}
	.front-cover {
		transform: rotateY(90deg) translateZ(calc(var(--thickness) / 2));
	}
	.back-cover {
		transform: rotateY(-90deg) translateZ(calc(var(--thickness) / 2));
	}
	.top {
		top: calc((var(--height) - var(--depth)) / 2);
		width: var(--thickness);
		height: var(--depth);
		transform: rotateX(90deg) translateZ(calc(var(--height) / 2));
		background: var(--color-base-30);
	}
</style>
