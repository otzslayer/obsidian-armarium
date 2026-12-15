<script lang="ts">
	import type { ReadingAction, Shelf, ShelfBasis, ShelfBook } from "../core/armarium";
	import { tick } from "svelte";
	import BookDetailPanel from "./BookDetailPanel.svelte";
	import {
		DETAIL_PANEL_WIDTH_PX,
		type DetailPlacement,
		detailPlacement,
		SHELVES_MIN_WIDTH_PX,
	} from "./bookshelf-layout";
	import type { CoverColorLoader } from "./cover-color";
	import { SHELF_BASIS_LABELS, shelfLabel } from "./status-labels";
	import { BOOK_BOX, DEFAULT_SPINE_COLOR, type Rgb, spineLayout, spineWidthPx, textColorOn } from "./synthetic-spine";

	interface Props {
		loadCoverColor?: CoverColorLoader;
		onReadingAction?: (path: string, action: ReadingAction) => Promise<boolean>;
		onOpenNote?: (path: string) => void;
		onSaveRating?: (path: string, rating: number | undefined) => Promise<boolean>;
		onSaveReview?: (path: string, review: string) => Promise<boolean>;
		onAddQuote?: (path: string, text: string, page: number) => Promise<boolean>;
		/** 선반 기준을 고르면 부른다. 새 기준의 선반은 setShelves로 받는다. */
		onBasisChange?: (basis: ShelfBasis) => void;
		onDeleteBook?: (book: ShelfBook) => Promise<void>;
	}

	let {
		loadCoverColor,
		onReadingAction,
		onOpenNote,
		onSaveRating,
		onSaveReview,
		onAddQuote,
		onBasisChange,
		onDeleteBook,
	}: Props = $props();

	let shelves = $state<Shelf[]>([]);
	let basis = $state<ShelfBasis>("status");
	/**
	 * 꺼낸 책의 경로. 책 객체 대신 경로를 두어, 독서 상태를 바꿔 선반이 다시 그려져도 같은 책을 꺼낸 채로 두고
	 * 책 노트가 사라지면 꺼낸 책도 없어진다.
	 */
	let pulledPath = $state<string | undefined>();
	/** 책을 꺼낸 선반의 키. 태그 선반에서는 책 하나가 여러 선반에 놓여 어느 자리의 책을 꺼냈는지도 알아야 한다. */
	let pulledFrom = $state<string | undefined>();
	const pulledBook = $derived(shelves.flatMap((shelf) => shelf.books).find((book) => book.path === pulledPath));
	/**
	 * 꺼낸 책이 보이는 선반. 꺼낸 선반에 그 책이 남아 있으면 그 선반이고, 독서 상태를 바꿔 다른 선반으로 옮겨 갔으면
	 * 그 책이 놓인 첫 선반이다.
	 */
	const pulledShelfKey = $derived.by(() => {
		const keys = shelves.filter((shelf) => shelf.books.some((b) => b.path === pulledPath)).map(shelfKey);
		return keys.find((key) => key === pulledFrom) ?? keys[0];
	});
	/** 불러오지 못한 표지 이미지 주소. 꺼낸 책의 표지 면을 색으로 칠한다. */
	let failedCovers = $state<Record<string, true>>({});
	/** 불러오지 못한 책등 이미지 주소. 네트워크가 없으면 합성 책등으로 대신한다(ADR-0003). */
	let failedSpines = $state<Record<string, true>>({});
	/** 표지 주소별 대표색. 뽑지 못한 표지는 null로 남겨 같은 책장에서 다시 요청하지 않는다. */
	let coverColors = $state<Record<string, Rgb | null>>({});

	/**
	 * 선반을 구분하는 키. 이름 앞에 기준을 붙여, 이름이 "미분류"인 카테고리 선반과 이름 없는 미분류 선반이 겹치지 않는다.
	 */
	function shelfKey(shelf: Shelf): string {
		switch (shelf.basis) {
			case "status":
				return `status:${shelf.status}`;
			case "category":
				return shelf.category === null ? "uncategorized" : `category:${shelf.category}`;
			case "tag":
				return shelf.tag === null ? "untagged" : `tag:${shelf.tag}`;
		}
	}

	/** 책등 이미지가 없거나 불러오지 못한 책은 합성 책등을 그린다. */
	function isSynthetic(book: ShelfBook): boolean {
		return book.spine.kind === "synthetic" || failedSpines[book.spine.url] === true;
	}

	/** 합성 책등의 배경색. 표지가 없거나 대표색을 아직 뽑지 못한 책은 기본색을 쓴다. */
	function spineColor(book: ShelfBook): Rgb {
		return (book.coverUrl && coverColors[book.coverUrl]) || DEFAULT_SPINE_COLOR;
	}

	function isPulled(shelf: Shelf, book: ShelfBook): boolean {
		return book.path === pulledPath && shelfKey(shelf) === pulledShelfKey;
	}

	async function togglePulled(shelf: Shelf, book: ShelfBook): Promise<void> {
		const pulled = isPulled(shelf, book);
		pulledPath = pulled ? undefined : book.path;
		pulledFrom = pulled ? undefined : shelfKey(shelf);
		if (pulled || placement !== "below-shelf") return;
		// 선반 아래에 생긴 패널이 화면 밑으로 벗어나면 선반 이름이 화면 위에 오도록 올려 꺼낸 책과 패널 윗부분을 함께 보여 준다.
		await tick();
		pulledSlot()?.closest(".armarium-shelf")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
	}

	function onBookKey(event: KeyboardEvent, shelf: Shelf, book: ShelfBook): void {
		if (event.key === "Enter" || event.key === " ") {
			event.preventDefault();
			togglePulled(shelf, book);
		}
	}

	/** 기준을 바꾸면 선반이 모두 바뀌므로 꺼낸 책을 제자리로 돌린다. */
	function onBasisSelect(event: Event & { currentTarget: HTMLSelectElement }): void {
		basis = event.currentTarget.value as ShelfBasis;
		pulledPath = undefined;
		onBasisChange?.(basis);
	}

	let layout = $state<HTMLElement>();
	/** 책장 화면의 폭. 창 폭이 아니라 화면 폭을 따라야 데스크톱에서 화면을 좁게 나눴을 때도 같은 배치가 된다. */
	let layoutWidth = $state(0);
	const placement = $derived(detailPlacement(layoutWidth));

	/** 꺼낸 책의 자리. */
	function pulledSlot(): HTMLElement | null | undefined {
		if (pulledPath === undefined || pulledShelfKey === undefined) return undefined;
		return layout?.querySelector<HTMLElement>(
			`.armarium-book-slot[data-shelf="${CSS.escape(pulledShelfKey)}"][data-path="${CSS.escape(pulledPath)}"]`,
		);
	}

	/**
	 * 책이나 상세 패널에 초점이 있을 때 Esc를 누르면 꺼낸 책을 제자리로 돌린다. 패널이 닫히면서 패널 버튼의 초점이
	 * 사라지지 않도록 초점을 꺼냈던 책으로 옮긴다.
	 */
	function onLayoutKey(event: KeyboardEvent): void {
		if (event.key !== "Escape" || !pulledPath) return;
		if (document.activeElement?.closest(".armarium-book-detail")) {
			pulledSlot()?.querySelector<HTMLElement>(".armarium-book")?.focus();
		}
		pulledPath = undefined;
	}

	/**
	 * 독서 상태를 바꾸면 꺼낸 책이 다른 선반으로 옮겨 가 가로 스크롤 밖에 놓일 수 있어 그 책을 화면 안으로 가져온다.
	 * 다른 책 노트가 바뀌어 책장을 다시 그릴 때는 사용자가 옮겨 둔 스크롤을 건드리지 않도록 독서 상태가 바뀔 때만 움직인다.
	 */
	let lastPulled: { path: string; status: string } | undefined;
	$effect(() => {
		const book = pulledBook;
		const moved = book && lastPulled?.path === book.path && lastPulled.status !== book.status;
		lastPulled = book && { path: book.path, status: book.status };
		if (!moved) return;
		const slot = pulledSlot();
		slot?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
		// 선반 아래의 패널도 책을 따라 옮겨 가므로 책만 보이고 패널이 화면 밑에 남지 않도록 선반 전체를 가져온다.
		if (placement === "below-shelf") {
			slot?.closest(".armarium-shelf")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
		}
	});

	/** 책과 상세 패널이 아닌 곳을 누르면 꺼낸 책을 제자리로 돌린다. 패널의 버튼을 누르는 동안에는 책을 꺼낸 채로 둔다. */
	function onLayoutClick(event: MouseEvent): void {
		const target = event.target instanceof Element ? event.target : null;
		if (!target?.closest(".armarium-book, .armarium-book-detail")) pulledPath = undefined;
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

	/** 배치를 정하는 detailPlacement와 같은 폭을 CSS가 쓰도록 넘긴다. */
	const layoutStyle = [
		`--shelves-min-width: ${SHELVES_MIN_WIDTH_PX}px`,
		`--detail-width: ${DETAIL_PANEL_WIDTH_PX}px`,
	].join("; ");

	/** 뷰가 책 노트 변화를 받을 때 부른다. 컴포넌트를 다시 마운트하지 않아 선반의 가로 스크롤 위치가 남는다. */
	export function setShelves(next: Shelf[], nextBasis: ShelfBasis): void {
		shelves = next;
		basis = nextBasis;
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	class="armarium-bookshelf-layout"
	style={layoutStyle}
	bind:this={layout}
	bind:clientWidth={layoutWidth}
	onclick={onLayoutClick}
	onkeydown={onLayoutKey}
>
	<div class="armarium-bookshelf" style={boxStyle}>
		<label class="armarium-shelf-basis">
			선반 기준
			<select class="dropdown" value={basis} onchange={onBasisSelect}>
				{#each Object.entries(SHELF_BASIS_LABELS) as [value, label] (value)}
					<option {value}>{label}</option>
				{/each}
			</select>
		</label>
		{#each shelves as shelf (shelfKey(shelf))}
			{@const key = shelfKey(shelf)}
			<section class="armarium-shelf">
				<h3 class="armarium-shelf-label">{shelfLabel(shelf)} <span>{shelf.books.length}</span></h3>
				<div class="armarium-shelf-row">
					{#each shelf.books as book (book.path)}
						{@const pulled = isPulled(shelf, book)}
						<!-- 두께와 책등 색 변수를 자리에 두어 자리 폭과 책 상자가 같은 값을 읽는다. -->
						<div class="armarium-book-slot" class:pulled style={bookStyle(book)} data-shelf={key} data-path={book.path}>
							<div
								class="armarium-book"
								class:pulled
								role="button"
								tabindex="0"
								aria-pressed={pulled}
								title={book.title}
								onclick={() => togglePulled(shelf, book)}
								onkeydown={(event) => onBookKey(event, shelf, book)}
							>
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
								<!-- 표지는 꺼낸 책에서만 받는다. 책등 이미지가 보이는 책은 꽂혀 있는 동안 표지를 받지 않는다. -->
								<div class="face front-cover">
									{#if pulled && book.coverUrl && !failedCovers[book.coverUrl]}
										{@const url = book.coverUrl}
										<img class="cover-image" src={url} alt="" onerror={() => (failedCovers[url] = true)} />
									{:else if pulled}
										<!-- 표지 이미지가 없거나 불러오지 못하면 빈 색 면 대신 제목을 보여 준다. -->
										<span class="cover-title">{book.title}</span>
									{/if}
								</div>
								<div class="face back-cover"></div>
								<div class="face top"></div>
							</div>
						</div>
					{:else}
						<p class="armarium-shelf-empty">책이 없습니다</p>
					{/each}
				</div>
				{#if placement === "below-shelf" && pulledBook && key === pulledShelfKey}
					{@render detail(pulledBook, placement)}
				{/if}
			</section>
		{:else}
			<p class="armarium-shelf-empty">책이 없습니다</p>
		{/each}
	</div>
	{#if placement === "side" && pulledBook}
		{@render detail(pulledBook, placement)}
	{/if}
</div>

{#snippet detail(book: ShelfBook, placement: DetailPlacement)}
	{@const path = book.path}
	<BookDetailPanel
		{book}
		{placement}
		onReadingAction={onReadingAction && ((action) => onReadingAction(path, action))}
		onOpenNote={onOpenNote && (() => onOpenNote(path))}
		onSaveRating={onSaveRating && ((rating) => onSaveRating(path, rating))}
		onSaveReview={onSaveReview && ((review) => onSaveReview(path, review))}
		onAddQuote={onAddQuote && ((text, page) => onAddQuote(path, text, page))}
		onDeleteBook={onDeleteBook && (() => onDeleteBook(book))}
	/>
{/snippet}

<style>
	/*
	 * 선반과 상세 패널이 나란히 들어가지 않는 좁은 화면에서는 패널을 꺼낸 책의 선반 아래에 둔다(detailPlacement).
	 * 줄바꿈으로 패널을 내리면 패널의 여백만큼 경계가 detailPlacement와 어긋나므로 줄바꿈하지 않는다.
	 */
	/* 책장 아래 빈 곳을 눌러도 꺼낸 책이 돌아가도록 화면 높이를 채운다. */
	.armarium-bookshelf-layout {
		display: flex;
		min-height: 100%;
	}
	.armarium-bookshelf {
		flex: 1 1 var(--shelves-min-width);
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: var(--size-4-6);
		padding: var(--size-4-4);
	}
	.armarium-shelf-basis {
		display: flex;
		align-items: center;
		gap: var(--size-4-2);
		color: var(--text-muted);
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
	 * 꺼낸 책이 표지를 정면으로 돌리면 표지 폭만큼 자리를 차지한다. 자리를 넓혀 이웃한 책을 옆으로 밀어내므로
	 * 꺼낸 책이 이웃 책과 겹치거나 앞뒤 순서를 따질 일이 없다.
	 */
	.armarium-book-slot {
		--book-color: var(--color-accent);
		flex: none;
		display: flex;
		justify-content: center;
		width: var(--thickness);
		transition: width 0.4s ease;
	}
	.armarium-book-slot.pulled {
		width: max(var(--thickness), var(--depth));
	}

	/*
	 * 면 다섯 개짜리 상자. x축이 두께, y축이 높이, z축이 표지 폭이고 책등이 화면 쪽(z+)을 본다.
	 * 각 책이 자기 perspective를 가져서 스크롤 위치와 관계없이 같은 모습으로 보인다.
	 */
	.armarium-book {
		flex: none;
		position: relative;
		width: var(--thickness);
		height: var(--height);
		transform-style: preserve-3d;
		/* 음수 각도라야 오른쪽(x+)의 앞표지가 보인다. 양수로 돌리면 왼쪽의 뒤표지가 보인다. */
		transform: perspective(800px) translateY(0) translateZ(0) rotateX(-6deg) rotateY(-10deg);
		/* 꺼낸 모습과 함수 목록을 맞춰야 회전이 중간 각도를 거쳐 자연스럽게 움직인다. */
		transition: transform 0.4s ease;
		cursor: pointer;
	}
	/*
	 * 앞표지(x+)가 화면 쪽을 보도록 돌리고 조금 들어 올려 앞으로 당긴다. 책등이 살짝 보이도록 90도보다 덜 돌린다.
	 * 앞으로 당긴 만큼 원근으로 커지므로 선반 위아래 여백에 잘리지 않을 만큼만 당긴다.
	 */
	.armarium-book.pulled {
		transform: perspective(800px) translateY(-8px) translateZ(30px) rotateX(-6deg) rotateY(-75deg);
	}
	.armarium-book.pulled .front-cover {
		filter: none;
	}
	.cover-title {
		display: block;
		padding: var(--size-4-3);
		color: var(--spine-text, var(--text-on-accent));
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.cover-image {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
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
