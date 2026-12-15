<script lang="ts">
	import type { Shelf, ShelfBook } from "../core/armarium";
	import type { CoverColorLoader } from "./cover-color";
	import { STATUS_LABELS } from "./status-labels";
	import { BOOK_BOX, DEFAULT_SPINE_COLOR, type Rgb, spineLayout, spineWidthPx, textColorOn } from "./synthetic-spine";

	let { loadCoverColor }: { loadCoverColor?: CoverColorLoader } = $props();

	let shelves = $state<Shelf[]>([]);
	/** 불러오지 못한 책등 이미지 주소. 네트워크가 없으면 합성 책등으로 대신한다(ADR-0003). */
	let failedSpines = $state<Record<string, true>>({});
	/** 표지 주소별 대표색. 뽑지 못한 표지는 null로 남겨 같은 책장에서 다시 요청하지 않는다. */
	let coverColors = $state<Record<string, Rgb | null>>({});

	/** 책등 이미지가 없거나 불러오지 못한 책은 합성 책등을 그린다. */
	function isSynthetic(book: ShelfBook): boolean {
		return book.spine.kind === "synthetic" || failedSpines[book.spine.url] === true;
	}

	/** 합성 책등의 배경색. 표지가 없거나 대표색을 아직 뽑지 못한 책은 기본색을 쓴다. */
	function spineColor(book: ShelfBook): Rgb {
		return (book.coverUrl && coverColors[book.coverUrl]) || DEFAULT_SPINE_COLOR;
	}

	function bookStyle(book: ShelfBook): string {
		const style = `--thickness: ${spineWidthPx(book.thickness)}px`;
		if (!isSynthetic(book)) return style;
		const color = spineColor(book);
		return `${style}; --book-color: rgb(${color.r} ${color.g} ${color.b}); --spine-text: ${textColorOn(color)}`;
	}

	// 합성 책등을 그리는 책의 표지에서만 대표색을 뽑는다. 실제 책등 이미지가 보이는 책은 표지를 받지 않는다.
	$effect(() => {
		if (!loadCoverColor) return;
		for (const book of shelves.flatMap((shelf) => shelf.books)) {
			const url = book.coverUrl;
			if (!url || url in coverColors || !isSynthetic(book)) continue;
			void loadCoverColor(url).then((color) => (coverColors[url] = color ?? null));
		}
	});

	/** 글자 배치 계산과 같은 치수를 CSS가 쓰도록 BOOK_BOX를 CSS 변수로 넘긴다. */
	const boxStyle = [
		`--height: ${BOOK_BOX.heightPx}px`,
		`--depth: ${BOOK_BOX.depthPx}px`,
		`--spine-padding: ${BOOK_BOX.spinePaddingPx}px`,
		`--title-share: ${BOOK_BOX.titleShare * 100}%`,
		`--min-font: ${BOOK_BOX.minFontPx}px`,
	].join("; ");

	/** 뷰가 책 노트 변화를 받을 때 부른다. 컴포넌트를 다시 마운트하지 않아 선반의 가로 스크롤 위치가 남는다. */
	export function setShelves(next: Shelf[]): void {
		shelves = next;
	}
</script>

<div class="armarium-bookshelf" style={boxStyle}>
	{#each shelves as shelf (shelf.status)}
		<section class="armarium-shelf">
			<h3 class="armarium-shelf-label">{STATUS_LABELS[shelf.status]} <span>{shelf.books.length}</span></h3>
			<div class="armarium-shelf-row">
				{#each shelf.books as book (book.path)}
					<div class="armarium-book" title={book.title} style={bookStyle(book)}>
						{#if book.spine.kind === "image" && !failedSpines[book.spine.url]}
							{@const url = book.spine.url}
							<img class="face spine spine-image" src={url} alt="" onerror={() => (failedSpines[url] = true)} />
						{:else}
							{@const layout = spineLayout({
								title: book.title,
								widthPx: spineWidthPx(book.thickness),
								hasDetails: Boolean(book.authors),
							})}
							<div
								class="face spine synthetic-spine"
								class:with-details={!layout.titleOnly}
								style={`font-size: ${layout.fontSizePx}px`}
							>
								<span class="spine-title">{book.title}</span>
								{#if !layout.titleOnly && book.authors}
									<span class="spine-author">{book.authors.join(", ")}</span>
								{/if}
							</div>
						{/if}
						{#if book.progress !== undefined}
							<div
								class="face reading-progress"
								style={`--progress: ${book.progress * 100}%`}
								title={`${Math.round(book.progress * 100)}% 읽음`}
							>
								<div class="reading-progress-fill"></div>
							</div>
						{/if}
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
		/* 상자를 rotateY(-10deg)로 돌리면 표지 면이 옆으로 약 21px(--depth 120px × sin 10°) 튀어나오므로 그보다 넓게 띄운다. */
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
		--book-color: var(--color-accent);
		flex: none;
		position: relative;
		width: var(--thickness);
		height: var(--height);
		transform-style: preserve-3d;
		/* 음수 각도라야 오른쪽(x+)의 앞표지가 보인다. 양수로 돌리면 왼쪽의 뒤표지가 보인다. */
		transform: perspective(800px) rotateX(-6deg) rotateY(-10deg);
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
		transform: translateZ(calc(var(--depth) / 2));
	}
	/* 위에서부터 제목과 저자를 세로로 잇는다. 넘치는 글자는 말줄임표로 자른다. */
	.synthetic-spine {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		padding: var(--spine-padding) 0;
		/* 아주 얇은 책등에서는 최소 글자 크기가 폭보다 넓을 수 있어 옆으로 넘친 글자를 자른다. */
		overflow: hidden;
		color: var(--spine-text);
		line-height: 1;
	}
	/* 실제 책등 이미지는 비율과 관계없이 책 두께와 높이에 맞춰 늘린다. */
	.spine-image {
		display: block;
		padding: 0;
		object-fit: fill;
	}
	.spine-title,
	.spine-author {
		flex: 0 1 auto;
		min-height: 0;
		writing-mode: vertical-rl;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	/* 제목은 저자와 함께 줄어들지 않고 먼저 자리를 차지한다. 저자를 넣는 책등에서는 BOOK_BOX.titleShare만큼만 쓴다. */
	.spine-title {
		flex-shrink: 0;
		max-height: 100%;
		font-weight: 600;
	}
	.with-details .spine-title {
		max-height: var(--title-share);
	}
	/* 저자는 제목이 쓰고 남은 자리를 쓴다. */
	.spine-author {
		font-size: max(var(--min-font), calc(1em - 2px));
	}
	/* 얇은 책에서도 보이도록 책등 왼쪽 가장자리에 세로로 놓고 아래에서부터 채운다. 책등보다 1px 앞에 띄워 가려지지 않게 한다. */
	.reading-progress {
		width: 4px;
		height: var(--height);
		display: flex;
		align-items: flex-end;
		background: rgb(0 0 0 / 0.35);
		transform: translateZ(calc(var(--depth) / 2 + 1px));
	}
	.reading-progress-fill {
		width: 100%;
		height: var(--progress);
		background: var(--color-accent);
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
