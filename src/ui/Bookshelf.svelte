<script lang="ts">
	import { onlyFavorites, type Shelf, type ShelfBasis, type ShelfBook } from "../core/armarium";
	import { tick } from "svelte";
	import BookDetailPanel, { type BookDetailActions } from "./BookDetailPanel.svelte";
	import {
		DETAIL_PANEL_WIDTH_PX,
		type DetailPlacement,
		detailPlacement,
		detailWidthPx,
		revealShiftPx,
		SHELVES_MIN_WIDTH_PX,
	} from "./bookshelf-layout";
	import type { CoverColorLoader } from "./cover-color";
	import { DetailDrafts } from "./detail-drafts";
	import Icon from "./Icon.svelte";
	import { progressLabel, SHELF_BASIS_LABELS, shelfLabel } from "./status-labels";
	import {
		BOOK_BOX,
		bookHeightPx,
		clothColor,
		coverWidthPx,
		imageSpineWidthPx,
		MAX_BOOK_HEIGHT_PX,
		PENDING_SPINE_COLOR,
		type Rgb,
		spineLayout,
		spineWidthPx,
		textColorOn,
	} from "./synthetic-spine";

	interface Props extends BookDetailActions {
		loadCoverColor?: CoverColorLoader;
		/** 선반 기준을 고르면 부른다. 새 기준의 선반은 setShelves로 받는다. */
		onBasisChange?: (basis: ShelfBasis) => void;
		/** 책장 옆 상세 패널의 저장된 폭(px). */
		detailWidth?: number;
		/** 패널 테두리를 끌기를 마쳤거나 방향키로 폭을 바꾸면 새 폭으로 부른다. */
		onDetailWidthChange?: (width: number) => void;
	}

	/** 상세 패널의 조작은 받은 그대로 패널에 넘긴다. */
	let {
		loadCoverColor,
		onBasisChange,
		detailWidth: savedDetailWidth = DETAIL_PANEL_WIDTH_PX,
		onDetailWidthChange,
		...detailActions
	}: Props = $props();

	/** 볼트에서 받은 모든 선반. */
	let allShelves = $state<Shelf[]>([]);
	/** 켜 둔 것을 잊고 책이 사라졌다고 오해하지 않도록 설정에 남기지 않고 책장을 열 때마다 끈 채로 시작한다. */
	let favoritesOnly = $state(false);
	/** 화면에 그리는 선반. */
	const shelves = $derived(favoritesOnly ? onlyFavorites(allShelves) : allShelves);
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
	/**
	 * 상세 패널에 쓰다 만 리뷰와 인용문. 좁은 화면에서는 독서 상태를 바꾸거나 화면 폭이 배치 경계를 넘으면 패널을
	 * 다시 그리므로 책장이 들고 있다. 책 노트에 영구 저장하지 않고 책장 화면을 닫으면 사라진다.
	 */
	const drafts = new DetailDrafts();
	/** 불러오지 못한 표지 이미지 주소. 꺼낸 책의 표지 면을 색으로 칠한다. */
	let failedCovers = $state<Record<string, true>>({});
	/** 불러온 표지 이미지의 원래 크기. 표지 면의 폭을 이미지 비율에 맞춰 표지가 잘리지 않게 한다. */
	let coverSizes = $state<Record<string, { width: number; height: number }>>({});
	/** 불러온 책등 이미지의 원래 크기. 책등 폭을 이미지 비율에 맞춰 책등이 늘어나지 않게 한다. */
	let spineSizes = $state<Record<string, { width: number; height: number }>>({});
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

	/**
	 * 책 상자의 색. 합성 책등의 배경이고 책머리 양옆의 표지 두께에도 쓴다. 표지가 없거나 대표색을 뽑지 못한 책은
	 * 제목으로 고른 천 장정 색을 쓰고, 대표색을 기다리는 합성 책등은 그동안 중립색으로 둔다. 실제 책등 이미지가 보이는
	 * 책은 표지를 받지 않으므로 천 장정 색이 책머리의 표지 두께에만 보인다.
	 */
	function spineColor(book: ShelfBook): Rgb {
		const url = book.coverUrl;
		if (!url) return clothColor(book.title);
		if (loadCoverColor && isSynthetic(book) && !(url in coverColors)) return PENDING_SPINE_COLOR;
		return coverColors[url] ?? clothColor(book.title);
	}

	function isPulled(shelf: Shelf, book: ShelfBook): boolean {
		return book.path === pulledPath && shelfKey(shelf) === pulledShelfKey;
	}

	/** 동작 줄이기를 켠 사용자에게는 화면을 미끄러뜨리지 않고 바로 옮긴다. */
	function scrollBehavior(): ScrollBehavior {
		return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
	}

	async function togglePulled(shelf: Shelf, book: ShelfBook): Promise<void> {
		const pulled = isPulled(shelf, book);
		pulledPath = pulled ? undefined : book.path;
		pulledFrom = pulled ? undefined : shelfKey(shelf);
		if (pulled || placement !== "below-shelf") return;
		// 선반 아래에 생긴 패널이 화면 밑으로 벗어나면 선반 이름이 화면 위에 오도록 올려 꺼낸 책과 패널 윗부분을 함께 보여 준다.
		await tick();
		pulledSlot()?.closest(".armarium-shelf")?.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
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

	/** 보이는 책이 바뀌므로 선반 기준을 바꿀 때처럼 꺼낸 책을 제자리로 돌린다. */
	function toggleFavoritesOnly(): void {
		favoritesOnly = !favoritesOnly;
		pulledPath = undefined;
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
		slot?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: scrollBehavior() });
		// 선반 아래의 패널도 책을 따라 옮겨 가므로 책만 보이고 패널이 화면 밑에 남지 않도록 선반 전체를 가져온다.
		if (placement === "below-shelf") {
			slot?.closest(".armarium-shelf")?.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
		}
	});

	/**
	 * 꺼낸 책을 선반의 가로 스크롤 안에 둔다. 옆에 패널이 열리거나 넓어지면 선반이 좁아지고, 책 자리는 표지 폭까지 서서히
	 * 넓어진다. 한 번만 스크롤하면 다 넓어지기 전의 자리에 맞춰지므로 선반이나 자리의 크기가 바뀔 때마다 맞춘다.
	 * 사용자가 스크롤할 때는 크기가 바뀌지 않아 옮겨 둔 자리를 건드리지 않는다.
	 */
	$effect(() => {
		const slot = pulledSlot();
		const row = slot?.closest<HTMLElement>(".armarium-shelf-row");
		if (!slot || !row) return;
		const observer = new ResizeObserver(() => {
			const margin = Number.parseFloat(getComputedStyle(slot).marginInlineEnd);
			row.scrollLeft += revealShiftPx(row.getBoundingClientRect(), slot.getBoundingClientRect(), margin);
		});
		observer.observe(slot);
		observer.observe(row);
		return () => observer.disconnect();
	});

	/** 책과 상세 패널이 아닌 곳을 누르면 꺼낸 책을 제자리로 돌린다. 패널의 버튼을 누르는 동안에는 책을 꺼낸 채로 둔다. */
	function onLayoutClick(event: MouseEvent): void {
		const target = event.target instanceof Element ? event.target : null;
		if (!target?.closest(".armarium-book, .armarium-book-detail, .armarium-detail-resizer")) pulledPath = undefined;
	}

	function bookStyle(book: ShelfBook): string {
		const color = spineColor(book);
		const height = bookHeightPx(book.height);
		const cover = book.coverUrl && !failedCovers[book.coverUrl] ? coverSizes[book.coverUrl] : undefined;
		const spine = isSynthetic(book) || book.spine.kind !== "image" ? undefined : spineSizes[book.spine.url];
		return [
			`--thickness: ${imageSpineWidthPx(height, spine, book.thickness)}px`,
			`--height: ${height}px`,
			`--depth: ${coverWidthPx(height, cover)}px`,
			`--book-color: rgb(${color.r} ${color.g} ${color.b})`,
			`--spine-text: ${textColorOn(color)}`,
		].join("; ");
	}

	/**
	 * 책 버튼의 이름. 책장에는 진행률을 그리지 않고 리본은 눈으로만 보이므로 화면 읽기 프로그램에는 이름으로 알린다.
	 * Obsidian 툴팁도 이 이름을 pre-wrap으로 보여 주므로 제목과 나머지를 줄바꿈으로 나눈다.
	 */
	function bookLabel(book: ShelfBook): string {
		const lines = [book.title];
		if (book.favorite) lines.push("즐겨찾기");
		if (book.progress !== undefined) lines.push(progressLabel(book.progress));
		return lines.join("\n");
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
		`--max-height: ${MAX_BOOK_HEIGHT_PX}px`,
		`--spine-padding: ${BOOK_BOX.spinePaddingPx}px`,
		`--title-share: ${BOOK_BOX.titleShare * 100}%`,
		`--min-font: ${BOOK_BOX.minFontPx}px`,
	].join("; ");

	/** 끌어서 정한 패널 폭. 처음에는 저장된 폭으로 그린다. */
	// svelte-ignore state_referenced_locally
	let requestedWidth = $state(savedDetailWidth);
	const detailWidth = $derived(detailWidthPx(requestedWidth, layoutWidth));

	/** 배치를 정하는 detailPlacement와 같은 폭을 CSS가 쓰도록 넘긴다. */
	const layoutStyle = $derived(
		[`--shelves-min-width: ${SHELVES_MIN_WIDTH_PX}px`, `--detail-width: ${detailWidth}px`].join("; "),
	);

	/** 패널 왼쪽 테두리를 끌기 시작한 자리와 그때의 폭. 끄는 중이 아니면 undefined다. */
	let resizeStart: { x: number; width: number } | undefined;
	const resizerLabelId = $props.id();
	/** 방향키 한 번에 바뀌는 폭. */
	const RESIZE_STEP_PX = 16;

	/** 화면 폭이 허락하는 만큼으로 줄인 폭을 기억해, 넓은 화면으로 돌아가도 실제로 보던 폭에서 시작한다. */
	function resizeTo(width: number): void {
		requestedWidth = detailWidthPx(width, layoutWidth);
	}

	function onResizeStart(event: PointerEvent & { currentTarget: HTMLElement }): void {
		if (event.button !== 0) return;
		event.preventDefault();
		event.currentTarget.setPointerCapture(event.pointerId);
		resizeStart = { x: event.clientX, width: detailWidth };
	}

	/** 패널이 오른쪽에 있으므로 테두리를 왼쪽으로 끌수록 넓어진다. */
	function onResizeMove(event: PointerEvent): void {
		if (resizeStart) resizeTo(resizeStart.width + resizeStart.x - event.clientX);
	}

	/** 끄는 동안에는 저장하지 않고 손을 뗄 때 한 번만 설정 파일에 쓴다. */
	function onResizeEnd(): void {
		if (!resizeStart) return;
		resizeStart = undefined;
		onDetailWidthChange?.(detailWidth);
	}

	function onResizeKey(event: KeyboardEvent): void {
		const step = event.key === "ArrowLeft" ? RESIZE_STEP_PX : event.key === "ArrowRight" ? -RESIZE_STEP_PX : 0;
		if (step === 0) return;
		event.preventDefault();
		resizeTo(detailWidth + step);
		onDetailWidthChange?.(detailWidth);
	}

	/** 뷰가 책 노트 변화를 받을 때 부른다. 컴포넌트를 다시 마운트하지 않아 선반의 가로 스크롤 위치가 남는다. */
	export function setShelves(next: Shelf[], nextBasis: ShelfBasis): void {
		allShelves = next;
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
		<div class="armarium-shelf-controls">
			<label class="armarium-shelf-basis">
				선반 기준
				<select class="dropdown" value={basis} onchange={onBasisSelect}>
					{#each Object.entries(SHELF_BASIS_LABELS) as [value, label] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
			<button type="button" class="armarium-favorite-filter" aria-pressed={favoritesOnly} onclick={toggleFavoritesOnly}>
				<Icon name="bookmark" />즐겨찾기만 보기
			</button>
		</div>
		{#each shelves as shelf (shelfKey(shelf))}
			{@const key = shelfKey(shelf)}
			<section class="armarium-shelf">
				<!-- 선반을 감싼 월넛 틀. 테두리가 기둥과 윗단이 되고, 안쪽이 그늘진 뒤판이 된다. -->
				<div class="armarium-shelf-frame">
					<h3 class="armarium-shelf-label">{shelfLabel(shelf)} <span>{shelf.books.length}</span></h3>
					<div class="armarium-shelf-board" aria-hidden="true"></div>
					<div class="armarium-shelf-row">
						{#each shelf.books as book (book.path)}
							{@const pulled = isPulled(shelf, book)}
							<!-- 두께, 높이, 책 색 변수를 자리에 두어 자리 폭과 책 상자, 그림자가 같은 값을 읽는다. -->
							<div
								class="armarium-book-slot"
								class:pulled
								style={bookStyle(book)}
								data-shelf={key}
								data-path={book.path}
							>
								<div
									class="armarium-book"
									class:pulled
									class:hardcover={book.binding === "hardcover"}
									role="button"
									tabindex="0"
									aria-pressed={pulled}
									aria-label={bookLabel(book)}
									data-tooltip-delay="300"
									title={book.title}
									onclick={() => togglePulled(shelf, book)}
									onkeydown={(event) => onBookKey(event, shelf, book)}
								>
									{#if book.spine.kind === "image" && !failedSpines[book.spine.url]}
										{@const url = book.spine.url}
										<img
											class="face spine spine-image"
											src={url}
											alt=""
											onload={(event) => {
												const image = event.currentTarget as HTMLImageElement;
												spineSizes[url] = { width: image.naturalWidth, height: image.naturalHeight };
											}}
											onerror={() => (failedSpines[url] = true)}
										/>
									{:else}
										{@const layout = spineLayout({
											title: book.title,
											widthPx: spineWidthPx(book.thickness),
											heightPx: bookHeightPx(book.height),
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
									<!-- 위에서 내려오는 빛과 둥근 책등의 음영. 실제 책등 이미지와 합성 책등에 같은 빛을 얹는다. -->
									<div class="face spine-shade"></div>
									<div class="face fore-edge"></div>
									<!--
										꽂힌 책도 비스듬히 돌아가 앞표지 면이 보이므로 표지 이미지를 받는다.
										화면 밖 책장까지 한꺼번에 요청하지 않도록 lazy로 불러온다.
									-->
									<div class="face front-cover">
										{#if book.coverUrl && !failedCovers[book.coverUrl]}
											{@const url = book.coverUrl}
											<img
												class="cover-image"
												src={url}
												alt=""
												loading="lazy"
												onload={(event) => {
													const image = event.currentTarget as HTMLImageElement;
													const { naturalWidth: width, naturalHeight: height } = image;
													coverSizes[url] = { width, height };
												}}
												onerror={() => (failedCovers[url] = true)}
											/>
										{:else if pulled}
											<!-- 표지 이미지가 없거나 불러오지 못하면 빈 색 면 대신 제목을 보여 준다. -->
											<span class="cover-title">{book.title}</span>
										{/if}
									</div>
									<div class="face back-cover"></div>
									{#if book.binding === "hardcover"}
										<div class="face page-top"></div>
										<div class="face headband"></div>
									{/if}
									<div class="face top"></div>
									{#if book.favorite}<div class="face favorite-ribbon"></div>{/if}
									<div class="face floor-shadow"></div>
								</div>
							</div>
						{:else}
							<p class="armarium-shelf-empty">책이 없습니다</p>
						{/each}
					</div>
				</div>
				{#if placement === "below-shelf" && pulledBook && key === pulledShelfKey}
					{@render detail(pulledBook, placement)}
				{/if}
			</section>
		{:else}
			<p class="armarium-shelf-empty">{favoritesOnly ? "즐겨찾기한 책이 없습니다" : "책이 없습니다"}</p>
		{/each}
	</div>
	{#if placement === "side" && pulledBook}
		<!--
			패널 왼쪽 테두리를 끌어 폭을 바꾼다. 패널 안에 두면 패널과 함께 스크롤되므로 패널 옆에 따로 둔다.
			Obsidian이 aria-label을 툴팁으로 띄우므로 이름은 숨긴 글로 붙인다.
		-->
		<!-- 초점을 받는 separator는 ARIA에서 조작 가능한 요소인데 Svelte 검사는 비대화형으로 본다. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			class="armarium-detail-resizer"
			role="separator"
			aria-orientation="vertical"
			aria-labelledby={resizerLabelId}
			aria-valuemin={DETAIL_PANEL_WIDTH_PX}
			aria-valuemax={Math.max(DETAIL_PANEL_WIDTH_PX, layoutWidth - SHELVES_MIN_WIDTH_PX)}
			aria-valuenow={detailWidth}
			tabindex="0"
			onpointerdown={onResizeStart}
			onpointermove={onResizeMove}
			onpointerup={onResizeEnd}
			onpointercancel={onResizeEnd}
			onkeydown={onResizeKey}
		>
			<span id={resizerLabelId} hidden>상세 패널 너비</span>
		</div>
		{@render detail(pulledBook, placement)}
	{/if}
</div>

{#snippet detail(book: ShelfBook, placement: DetailPlacement)}
	<BookDetailPanel {book} {placement} {drafts} {...detailActions} />
{/snippet}

<style>
	/*
	 * 선반과 상세 패널이 나란히 들어가지 않는 좁은 화면에서는 패널을 꺼낸 책의 선반 아래에 둔다(detailPlacement).
	 * 줄바꿈으로 패널을 내리면 패널의 여백만큼 경계가 detailPlacement와 어긋나므로 줄바꿈하지 않는다.
	 */
	/*
	 * 책장 아래 빈 곳을 눌러도 꺼낸 책이 돌아가도록 화면 높이를 채운다. 화면 전체가 아니라 선반과 상세 패널이 따로
	 * 스크롤해야 아래 선반의 책을 꺼내도 옆의 패널이 화면 위쪽 밖에 남지 않는다.
	 */
	.armarium-bookshelf-layout {
		/* 책을 꺼내고 돌려놓는 움직임. 누르자마자 움직이기 시작해 천천히 멈추고, 도중에 다시 누르면 그 자리에서 돌아간다. */
		--pull-motion: 0.4s cubic-bezier(0.22, 1, 0.36, 1);
		display: flex;
		height: 100%;
		/* 패널이 오른쪽에서 들어오는 동안 화면 밖으로 나간 만큼 가로 스크롤이 생기지 않게 한다. */
		overflow-x: clip;
	}
	/*
	 * 선반과 패널 사이의 구분선이자 패널 폭을 바꾸는 끌기 손잡이. 패널은 내용만큼만 길어서 패널 테두리로 그리면 선이 화면
	 * 중간에서 끊기므로, 화면 높이를 채우는 손잡이가 선을 그린다. 폭은 잡기 쉽게 주되 음수 여백으로 선반과 패널 사이에 자리를 차지하지
	 * 않게 해서 detailPlacement가 계산한 폭이 그대로 맞는다.
	 */
	.armarium-detail-resizer {
		position: relative;
		z-index: 1;
		flex: 0 0 8px;
		margin: 0 -4px;
		cursor: col-resize;
		touch-action: none;
	}
	.armarium-detail-resizer::after {
		content: "";
		position: absolute;
		inset: 0 3px 0 4px;
		background: var(--background-modifier-border);
	}
	.armarium-detail-resizer:hover::after,
	.armarium-detail-resizer:active::after,
	.armarium-detail-resizer:focus-visible::after {
		inset: 0 3px;
		background: var(--interactive-accent);
	}
	.armarium-detail-resizer:focus-visible {
		outline: none;
	}
	/*
	 * 서재의 무광 월넛 책장을 본뜬 색이다. 처음에는 로즈 열람실의 화이트 오크를 따랐으나
	 * (docs/research/2026-12-15-bookshelf-design.md) 밝은 주황빛이 가볍게 보여 채도와 명도를 낮췄다.
	 * 책장은 테마와 관계없이 같은 월넛색인 물건으로 그리고, 선반 안쪽 그늘만 테마에 맞춰 바꾼다.
	 */
	.armarium-bookshelf {
		--wood-light: #6e4b32;
		--wood: #553823;
		--wood-dark: #34210f;
		--wood-edge: #8f6a4b;
		/* 오래 손이 닿아 광이 죽은 놋쇠. 글자 뒤는 밝게 두어 짙은 음각 글자와 대비를 지킨다. */
		--brass-light: #c9ad74;
		--brass: #9a7d48;
		--brass-dark: #4d3b1f;
		--shelf-back-top: #170d06;
		--shelf-back-bottom: #2a190e;
		/* 월넛 결. 가로 주파수를 낮춘 잡음이 나뭇결 줄무늬가 된다. 타일 하나를 모든 판재가 함께 쓴다. */
		--wood-grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='60'%3E%3Cfilter id='g' x='0' y='0' width='1' height='1'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.006 .32' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .22 0 0 0 0 .11 0 0 0 0 .04 0 0 0 1.1 -.35'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E");
		--wood-grain-vertical: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='240'%3E%3Cfilter id='g' x='0' y='0' width='1' height='1'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.32 .006' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .22 0 0 0 0 .11 0 0 0 0 .04 0 0 0 1.1 -.35'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E");
		/* 천 장정의 올. 회색 잡음을 책 색 위에 soft-light로 얹어 밝은 색과 어두운 색 모두에 결이 보인다. */
		--cloth-grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Cfilter id='c' x='0' y='0' width='1' height='1'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23c)'/%3E%3C/svg%3E");
		/* 각 책을 보는 눈의 높이(선반 바닥에서). 가장 큰 책보다 높아서 책머리가 조금 보인다. */
		--eye-height: calc(var(--max-height) + 70px);
		/* 선반 판의 앞턱 두께와 책 뒤로 보이는 판 윗면의 깊이. */
		--lip: 20px;
		/* 책을 앞턱 끝에서 이만큼 안쪽에 세워 책 앞으로 판 윗면이 조금 보이게 한다. */
		--setback: 6px;
		/*
		 * 눈이 책보다 높아 책 뒤쪽 아래 모서리가 원근으로 올라가 보인다. 가장 넓은 표지(200px)에서 약 58px
		 * (--eye-height 350px × (1 − 1000 / (1000 + --depth 200px)))이다. 그 모서리가 판 윗면 위에 놓이도록 판 윗면을
		 * --setback과 이 값을 더한 것보다 높게 그린다.
		 */
		--board-depth: 66px;
		--rail: 38px;
		--upright: 12px;
		flex: 1 1 var(--shelves-min-width);
		min-width: 0;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		padding: var(--size-4-4);
	}
	:global(.theme-dark) .armarium-bookshelf {
		--shelf-back-top: #0b0603;
		--shelf-back-bottom: #1a0f08;
	}
	.armarium-shelf-controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--size-4-2) var(--size-4-4);
		margin-bottom: var(--size-4-6);
		color: var(--text-muted);
	}
	.armarium-shelf-basis {
		display: flex;
		align-items: center;
		gap: var(--size-4-2);
	}
	/* 켜면 책갈피를 채우고 바탕을 깔아, 책이 일부만 보이는 까닭을 알 수 있게 한다. */
	.armarium-favorite-filter {
		display: inline-flex;
		align-items: center;
		gap: var(--size-4-1);
		padding: var(--size-4-1) var(--size-4-2);
		border: none;
		border-radius: var(--radius-s);
		background: none;
		box-shadow: none;
		color: var(--text-muted);
		font-size: var(--font-ui-small);
	}
	.armarium-favorite-filter:hover,
	.armarium-favorite-filter[aria-pressed="true"] {
		background: var(--background-modifier-hover);
		color: var(--text-normal);
	}
	.armarium-favorite-filter[aria-pressed="true"] :global(.armarium-icon) {
		fill: currentColor;
	}
	.armarium-favorite-filter:focus-visible {
		outline: 2px solid var(--interactive-accent);
		outline-offset: 1px;
	}
	/* 선반을 사이 없이 쌓아 한 책장으로 보이게 한다. 위 선반의 판 앞턱 바로 밑에 다음 선반의 윗단이 붙는다. */
	.armarium-shelf + .armarium-shelf .armarium-shelf-frame {
		border-radius: 0;
	}
	/*
	 * 맨 위 선반에는 기둥 밖으로 조금 나온 몰딩을, 맨 아래 선반에는 받침을 단다. 상자가 아니라 바닥에 선 가구로 보이게 한다.
	 * 몰딩은 윗단 위로, 받침은 판 앞턱 밑으로 붙인다.
	 */
	.armarium-shelf:first-of-type .armarium-shelf-frame::before,
	.armarium-shelf:last-of-type .armarium-shelf-frame::after {
		content: "";
		position: absolute;
		left: calc(var(--upright) * -1 - 6px);
		right: calc(var(--upright) * -1 - 6px);
		border-radius: 2px;
		pointer-events: none;
	}
	.armarium-shelf:first-of-type .armarium-shelf-frame {
		margin-top: 12px;
	}
	.armarium-shelf:first-of-type .armarium-shelf-frame::before {
		bottom: calc(100% + var(--rail));
		height: 12px;
		background: linear-gradient(
			180deg,
			var(--wood-edge),
			var(--wood-light) 2px,
			var(--wood) 55%,
			var(--wood-dark) calc(100% - 2px),
			rgb(0 0 0 / 0.6)
		);
		box-shadow: 0 2px 3px rgb(10 5 0 / 0.5);
	}
	.armarium-shelf:last-of-type .armarium-shelf-frame {
		margin-bottom: 18px;
	}
	.armarium-shelf:last-of-type .armarium-shelf-frame::after {
		top: 100%;
		height: 18px;
		background:
			linear-gradient(180deg, rgb(0 0 0 / 0.55), transparent 5px),
			linear-gradient(180deg, var(--wood), var(--wood-dark));
		box-shadow: 0 3px 5px rgb(10 5 0 / 0.45);
	}

	/*
	 * 나무 기둥과 윗단은 테두리 영역에, 그늘진 뒤판은 안쪽 영역에 칠한다. 안쪽 그림자는 테두리 안쪽에 생기므로
	 * 윗단 밑과 기둥 옆에 지는 그늘이 된다.
	 */
	.armarium-shelf-frame {
		position: relative;
		border: var(--upright) solid transparent;
		border-top-width: var(--rail);
		border-bottom: 0;
		border-radius: 3px 3px 0 0;
		background:
			radial-gradient(70% 55% at 50% 0%, rgb(255 190 120 / 0.13), transparent 70%) padding-box,
			linear-gradient(180deg, var(--shelf-back-top), var(--shelf-back-bottom)) padding-box,
			var(--wood-grain-vertical) 0 0 / 60px 240px border-box,
			linear-gradient(
					90deg,
					var(--wood-dark),
					var(--wood) 1.5%,
					var(--wood-light) 50%,
					var(--wood) 98.5%,
					var(--wood-dark)
				)
				border-box;
		box-shadow:
			inset 0 14px 16px -8px rgb(0 0 0 / 0.75),
			inset 8px 0 12px -8px rgb(0 0 0 / 0.6),
			inset -8px 0 12px -8px rgb(0 0 0 / 0.6),
			0 1px 0 var(--wood-dark);
	}
	/* 윗단에 붙은 놋쇠 이름판. */
	.armarium-shelf-label {
		position: absolute;
		top: calc(var(--rail) * -1 + 5px);
		/* 이름판 위아래로 윗단 나무가 조금씩 보이게 높이를 맞춘다. */
		height: calc(var(--rail) - 10px);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		gap: 0.5em;
		left: var(--size-4-4);
		/* 긴 태그 이름도 윗단 안에 머물도록 자른다. */
		max-width: calc(100% - 2 * var(--size-4-4));
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		margin: 0;
		padding: 0 12px;
		border: 1px solid var(--brass-dark);
		border-radius: 2px;
		/* 무광 놋쇠라 밝기 차를 작게 두고, 아래쪽만 조금 어두워져 금속 판으로 보인다. */
		background: linear-gradient(180deg, #d2b87f, var(--brass-light) 40%, #b3965c 90%, var(--brass));
		box-shadow:
			inset 0 1px 0 rgb(255 240 200 / 0.35),
			inset 0 -1px 0 rgb(60 40 10 / 0.3),
			0 1px 2px rgb(0 0 0 / 0.55);
		/* 글자를 판에 새긴 듯 아래쪽에만 밝은 테를 둔다. */
		color: #24180a;
		font-size: var(--font-ui-small);
		font-weight: 600;
		line-height: 1.2;
		letter-spacing: 0.06em;
		text-shadow: 0 1px 0 rgb(255 238 195 / 0.45);
	}
	.armarium-shelf-label span {
		font-variant-numeric: tabular-nums;
		color: #47361a;
	}
	/*
	 * 선반 판. 맨 아래가 앞턱이고 그 위가 책 뒤로 비스듬히 보이는 판 윗면이다. 윗면은 앞쪽이 빛을 받아 밝고
	 * 뒤판에 닿는 안쪽이 어둡다. 판이 아래 선반 위로 그림자를 떨군다.
	 */
	.armarium-shelf-board {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: calc(var(--lip) + var(--board-depth));
		background:
			linear-gradient(
				180deg,
				transparent calc(100% - var(--lip)),
				var(--wood-edge) calc(100% - var(--lip)),
				var(--wood-edge) calc(100% - var(--lip) + 1px),
				transparent calc(100% - var(--lip) + 1px)
			),
			linear-gradient(
				180deg,
				rgb(0 0 0 / 0.7),
				rgb(0 0 0 / 0.3) 4px,
				rgb(0 0 0 / 0.12) 40%,
				transparent calc(100% - var(--lip)),
				transparent calc(100% - var(--lip) + 2px),
				rgb(0 0 0 / 0.08) calc(100% - 4px),
				rgb(0 0 0 / 0.35)
			),
			var(--wood-grain) 0 0 / 240px 60px,
			linear-gradient(
				180deg,
				var(--wood-dark),
				var(--wood-light) calc(100% - var(--lip)),
				var(--wood-light) calc(100% - var(--lip)),
				var(--wood)
			);
		box-shadow: 0 6px 8px -4px rgb(20 10 0 / 0.55);
	}
	/* 책이 많으면 선반을 가로로 스크롤한다. 아래 여백에 선반 앞턱과 책 앞의 판 윗면이 비쳐 보인다. */
	/* Obsidian은 모든 요소에 border-box를 써서 그대로 두면 min-height에 여백이 들어가 미리보기보다 선반이 낮아진다. */
	.armarium-shelf-row {
		box-sizing: content-box;
		position: relative;
		z-index: 0;
		display: flex;
		align-items: flex-end;
		/*
		 * 실제 책장처럼 책을 붙여 꽂는다. 상자를 rotateY(-10deg)로 돌려 옆으로 튀어나온 앞표지 면은 나중에 그리는
		 * 오른쪽 책이 덮으므로 맨 오른쪽 책의 앞표지만 보인다. 1px 틈으로 책과 책의 경계를 남긴다.
		 */
		gap: 1px;
		min-height: calc(var(--max-height) + var(--size-4-6));
		padding: var(--size-4-6) var(--size-4-6) calc(var(--lip) + var(--setback));
		overflow-x: auto;
		overflow-y: hidden;
	}
	.armarium-shelf-empty {
		align-self: center;
		color: var(--text-faint);
	}
	.armarium-shelf-row > .armarium-shelf-empty {
		color: rgb(255 235 205 / 0.55);
	}

	/*
	 * 꺼낸 책이 표지를 정면으로 돌리면 표지 폭만큼 자리를 차지한다. 자리를 넓혀 이웃한 책을 옆으로 밀어내므로
	 * 꺼낸 책이 이웃 책과 겹치거나 앞뒤 순서를 따질 일이 없다.
	 *
	 * 자리마다 눈의 위치를 정한다. 눈은 책 가운데 위, 선반 바닥에서 --eye-height 높이에 있어 책머리가 조금 보이고
	 * 책 뒤쪽 모서리가 판 윗면을 따라 올라가 보인다. 자리는 책 높이만큼이라 눈 높이를 자리 위쪽에서 잰다.
	 */
	.armarium-book-slot {
		position: relative;
		flex: none;
		display: flex;
		justify-content: center;
		width: var(--thickness);
		height: var(--height);
		perspective: 1000px;
		perspective-origin: 50% calc(var(--height) - var(--eye-height));
		transition:
			width var(--pull-motion),
			margin var(--pull-motion);
	}
	/* 꺼낸 책은 앞으로 당겨 원근으로 커지므로 이웃한 책에 겹치지 않게 양옆을 띄운다. */
	.armarium-book-slot.pulled {
		width: max(var(--thickness), var(--depth));
		margin-inline: var(--size-4-6);
	}
	/*
	 * 꺼낸 책의 바닥 그림자. 들어 올린 책은 판에서 떨어져 밑에 넓고 옅은 그림자가 진다. 꽂힌 책의 그림자는 책 상자 안의
	 * .floor-shadow 면이 그린다. 흐림 필터 대신 그라디언트로 그려 스크롤이 무겁지 않다. 책보다 먼저 그려 책 밑에 깔린다.
	 */
	.armarium-book-slot::before {
		content: "";
		position: absolute;
		left: -12px;
		right: -12px;
		bottom: -8px;
		height: 30px;
		background:
			radial-gradient(closest-side at 40% 85%, rgb(10 5 0 / 0.7), rgb(10 5 0 / 0.3) 55%, transparent),
			radial-gradient(farthest-side at 55% 70%, rgb(10 5 0 / 0.25), transparent);
		opacity: 0;
		pointer-events: none;
		transition: opacity var(--pull-motion);
	}
	.armarium-book-slot.pulled::before {
		opacity: 0.8;
	}

	/*
	 * 면 다섯 개짜리 상자. x축이 두께, y축이 높이, z축이 표지 폭이고 책등이 화면 쪽(z+)을 본다.
	 * 상자를 표지 폭의 절반만큼 뒤로 밀어 책등이 자리 면(z=0)에 놓인다. 그래야 책등이 원근으로 커지지 않고
	 * 책등 아래 모서리가 선반 바닥선에 닿는다.
	 */
	.armarium-book {
		flex: none;
		position: relative;
		width: var(--thickness);
		height: var(--height);
		transform-style: preserve-3d;
		/* 음수 각도라야 오른쪽(x+)의 앞표지가 보인다. 양수로 돌리면 왼쪽의 뒤표지가 보인다. */
		transform: translateY(0) translateZ(calc(var(--depth) / -2)) rotateY(-10deg);
		/* 꺼낸 모습과 함수 목록을 맞춰야 회전이 중간 각도를 거쳐 자연스럽게 움직인다. */
		transition: transform var(--pull-motion);
		cursor: pointer;
	}
	/*
	 * 앞표지(x+)가 화면 쪽을 보도록 돌리고 조금 들어 올려 앞으로 당긴다. 책등이 살짝 보이도록 90도보다 덜 돌린다.
	 * 앞으로 당긴 만큼 원근으로 커지므로 선반 위아래 여백에 잘리지 않을 만큼만 당긴다.
	 */
	.armarium-book.pulled {
		transform: translateY(-10px) translateZ(calc(var(--depth) / -2 + 40px)) rotateY(-75deg);
	}
	/*
	 * 마우스를 올린 책은 조금, 누르고 있는 책은 더 앞으로 나와 곧 꺼내질 방향을 미리 보여 준다. 앞으로 나오면 눈 높이
	 * 아래의 책 밑동이 원근으로 내려오므로 그만큼 들어 올린다. 밑동이 제자리에 있어야 책 아래쪽에 올린 마우스가 책을 벗어나
	 * 떨리지 않는다. 터치 기기에서는 손을 뗀 뒤에도 hover가 남으므로 누를 때만 움직인다.
	 */
	@media (hover: hover) {
		.armarium-book:not(.pulled):hover {
			transform: translateY(-4px) translateZ(calc(var(--depth) / -2 + 12px)) rotateY(-10deg);
		}
	}
	.armarium-book:not(.pulled):active {
		transform: translateY(-8px) translateZ(calc(var(--depth) / -2 + 24px)) rotateY(-10deg);
		transition-duration: 0.1s;
	}
	/* 꺼낸 책을 누르면 돌아갈 방향인 뒤로 조금 물러난다. */
	.armarium-book.pulled:active {
		transform: translateY(-8px) translateZ(calc(var(--depth) / -2 + 28px)) rotateY(-75deg);
		transition-duration: 0.1s;
	}
	.armarium-book:focus-visible {
		outline: none;
	}
	.armarium-book:focus-visible .spine-shade,
	/* 꺼낸 책은 책등이 몇 px 폭으로만 보여 정면을 보는 앞표지에도 그린다. 표지 이미지 위에 놓인 ::after 면에 그려야 가려지지 않는다. */
	.armarium-book.pulled:focus-visible .front-cover::after {
		box-shadow:
			inset 0 0 0 2px var(--interactive-accent),
			0 0 0 1px var(--interactive-accent);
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
	.spine-shade,
	.fore-edge {
		width: var(--thickness);
		height: var(--height);
	}
	.spine {
		transform: translateZ(calc(var(--depth) / 2));
	}
	/*
	 * 둥근 책등이 위에서 빛을 받은 모습. 양 가장자리는 표지와 이어지는 홈이라 어둡고 왼쪽 3할쯤에 빛이 맺힌다.
	 * 위는 따뜻한 빛을 받고 아래로 갈수록 어두워진다. 책등보다 조금 앞에 띄워 책등과 겹쳐 깜박이지 않게 한다.
	 */
	.spine-shade {
		background:
			linear-gradient(
				90deg,
				rgb(0 0 0 / 0.32),
				rgb(0 0 0 / 0.08) 10%,
				rgb(255 255 255 / 0.1) 28%,
				rgb(255 255 255 / 0.02) 50%,
				rgb(0 0 0 / 0.06) 80%,
				rgb(0 0 0 / 0.3)
			),
			linear-gradient(180deg, rgb(255 228 185 / 0.16), transparent 22%, transparent 65%, rgb(0 0 0 / 0.26));
		transform: translateZ(calc(var(--depth) / 2 + 0.5px));
		pointer-events: none;
	}
	/*
	 * 천 장정 합성 책등. 제목은 위, 저자는 아래에 두고(kellygrass/livres), 위아래 끝에 옛 장정처럼 가는 줄 두 개를 두른다.
	 * 넘치는 글자는 말줄임표로 자른다.
	 */
	.synthetic-spine {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
		padding: var(--spine-padding) 0;
		/* 아주 얇은 책등에서는 최소 글자 크기가 폭보다 넓을 수 있어 옆으로 넘친 글자를 자른다. */
		overflow: hidden;
		color: var(--spine-text);
		line-height: 1;
		background:
			var(--cloth-grain) 0 0 / 96px 96px,
			var(--book-color);
		background-blend-mode: soft-light, normal;
	}
	.synthetic-spine::before,
	.synthetic-spine::after {
		content: "";
		position: absolute;
		left: 0;
		right: 0;
		/* border-box에서는 두 줄 사이 틈이 사라져 굵은 줄 하나가 되므로 content-box로 둔다. */
		box-sizing: content-box;
		height: 2px;
		border-block: 1px solid currentColor;
		opacity: 0.4;
	}
	.synthetic-spine::before {
		top: 2px;
	}
	.synthetic-spine::after {
		bottom: 2px;
	}
	/* 책등 폭은 이미지 비율로 정하므로 fill은 반올림 차이와 폭 범위로 자른 만큼만 늘린다. */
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
		font-weight: 700;
	}
	.with-details .spine-title {
		max-height: var(--title-share);
	}
	/* 저자는 제목이 쓰고 남은 자리를 쓴다. 제목보다 작고 옅게, 자간을 조금 벌려 쓴다. */
	.spine-author {
		font-size: max(var(--min-font), calc(1em - 2px));
		font-weight: 500;
		letter-spacing: 0.06em;
		opacity: 0.78;
	}
	/* 책배. 종이를 겹친 줄무늬에 양옆 표지 두께를 두른다. */
	.fore-edge {
		transform: rotateY(180deg) translateZ(calc(var(--depth) / 2));
		background:
			linear-gradient(90deg, var(--book-color) 0 1.5px, transparent 1.5px calc(100% - 1.5px), var(--book-color) 0),
			repeating-linear-gradient(90deg, #f1eadb 0 1px, #ddd2bc 1px 2px);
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
	/* 꺼내 펼친 표지에서 책등 쪽 접히는 자리의 홈. */
	.front-cover::after {
		content: "";
		position: absolute;
		inset: 0;
		background: linear-gradient(
			90deg,
			rgb(0 0 0 / 0.3),
			rgb(0 0 0 / 0.05) 4%,
			rgb(255 255 255 / 0.12) 6%,
			transparent 10%,
			transparent 85%,
			rgb(0 0 0 / 0.12)
		);
		pointer-events: none;
	}
	.back-cover {
		transform: rotateY(-90deg) translateZ(calc(var(--thickness) / 2));
	}
	/* 책머리. 위에서 내려다보면 종이 단면이 보이고 양옆에 표지 두께가 보인다. */
	.top {
		top: calc((var(--height) - var(--depth)) / 2);
		width: var(--thickness);
		height: var(--depth);
		transform: rotateX(90deg) translateZ(calc(var(--height) / 2));
		background:
			linear-gradient(90deg, var(--book-color) 0 1.5px, transparent 1.5px calc(100% - 1.5px), var(--book-color) 0),
			linear-gradient(180deg, rgb(0 0 0 / 0.18), transparent 40%),
			repeating-linear-gradient(90deg, #f4eee1 0 1px, #e2d8c4 1px 2px);
	}
	/*
	 * 양장본. 바깥 치수는 그대로 두고 책머리를 두꺼운 표지판과 그보다 안으로 들어간 속지로 나눈다. 얇은 책도 속지가
	 * 보이도록 표지판 두께를 책 두께의 2할까지만 쓴다.
	 */
	.hardcover {
		--board: min(3px, calc(var(--thickness) * 0.2));
		--square: 4px;
	}
	/* 앞뒤 표지판과 책등의 윗단만 남기고 가운데를 비워 안으로 들어간 속지가 보이게 한다. */
	.hardcover .top {
		background: none;
		border: solid color-mix(in srgb, var(--book-color), white 18%);
		border-width: 0 var(--board) var(--board);
	}
	/* 책배도 속지와 같은 높이로 낮추고 표지판 안쪽으로 들인다. */
	.hardcover .fore-edge {
		top: var(--square);
		height: calc(var(--height) - var(--square));
		transform: rotateY(180deg) translateZ(calc(var(--depth) / 2 - var(--square)));
	}
	/* 표지판보다 --square만큼 낮은 속지 윗면. */
	.page-top {
		--length: calc(var(--depth) - var(--square) - var(--board));
		top: calc((var(--height) - var(--length)) / 2);
		left: var(--board);
		width: calc(var(--thickness) - 2 * var(--board));
		height: var(--length);
		transform: rotateX(90deg) translateY(calc((var(--square) - var(--board)) / 2))
			translateZ(calc(var(--height) / 2 - var(--square)));
		background:
			linear-gradient(90deg, rgb(0 0 0 / 0.35), transparent 3px calc(100% - 3px), rgb(0 0 0 / 0.35)),
			repeating-linear-gradient(90deg, #f4eee1 0 1px, #e2d8c4 1px 2px);
	}
	/*
	 * 속지와 책등 사이에 두 색 실로 엮은 머리띠. 실제로는 표지판보다 낮지만 그러면 책등에 가려 꽂힌 책에서 보이지 않으므로
	 * 책등 위로 조금 올려 양장본임을 알아보게 한다.
	 */
	.headband {
		--rise: 3px;
		top: calc(-1 * var(--rise));
		left: var(--board);
		width: calc(var(--thickness) - 2 * var(--board));
		height: calc(2 * var(--rise));
		border-radius: var(--rise) var(--rise) 0 0;
		transform: translateZ(calc(var(--depth) / 2 - var(--board)));
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.25), transparent 30%),
			repeating-linear-gradient(90deg, #a8322a 0 2px, #f3e6c8 2px 4px);
	}
	/* 두꺼운 표지판이 책등과 만나는 자리의 깊은 홈. 종이 표지의 접힌 자국보다 넓고 짙다. */
	.hardcover .front-cover::after {
		background: linear-gradient(
			90deg,
			rgb(255 255 255 / 0.1),
			rgb(0 0 0 / 0.08) 4%,
			rgb(0 0 0 / 0.45) 6%,
			rgb(0 0 0 / 0.2) 8%,
			rgb(255 255 255 / 0.25) 9.5%,
			transparent 12%,
			transparent 85%,
			rgb(0 0 0 / 0.12)
		);
	}
	/*
	 * 즐겨찾기한 책의 가름끈. 책 밑에서 선반 앞턱으로 늘어뜨려 책등의 제목을 가리지 않고, 책 높이와 관계없이 모든 리본이
	 * 한 줄에 놓여 훑어보기 쉽다. 배경이 늘 월넛 앞턱이라 어떤 색의 책에서도 똑같이 눈에 띈다.
	 * 색각에 따라 빨강과 월넛색이 비슷해 보일 수 있어 크림색 테를 둘러 명암으로도 구분한다.
	 */
	.favorite-ribbon {
		--w: clamp(8px, calc(var(--thickness) * 0.65), 16px);
		top: calc(100% - 1px);
		left: calc((var(--thickness) - var(--w)) / 2);
		width: var(--w);
		height: 24px;
		background: none;
		/* 책등보다 조금 앞에 띄워 책등이나 바닥 그림자와 겹쳐 깜박이지 않게 한다. */
		transform: translateZ(calc(var(--depth) / 2 + 1.5px));
		transition: transform var(--pull-motion);
		filter: drop-shadow(0 1px 1.5px rgb(0 0 0 / 0.6));
		pointer-events: none;
	}
	/* 끝을 제비꼬리로 자른다. 바깥 요소를 자르면 그림자까지 잘리므로 안쪽 면만 자른다. */
	.favorite-ribbon::before {
		content: "";
		position: absolute;
		inset: 0;
		background:
			linear-gradient(180deg, rgb(0 0 0 / 0.35), transparent 5px),
			linear-gradient(90deg, #fff1d6 0 1.5px, #e8322b 1.5px, #ff5244 40%, #e8322b calc(100% - 1.5px), #fff1d6 0);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 6px), 0 100%);
	}
	/*
	 * 꺼낸 책에서는 실제 가름끈처럼 책장 사이에서 앞표지와 나란히 늘어뜨린다. 책등에 붙여 두면 옆모습만 남아 거의 보이지 않고,
	 * 화면 정면으로 되돌리면 책만 돌고 리본은 제자리에 남은 것처럼 보인다.
	 */
	.armarium-book.pulled .favorite-ribbon {
		transform: translateZ(calc(var(--depth) / 2 - 24px)) rotateY(90deg);
	}
	/*
	 * 꽂힌 책이 판 윗면에 닿은 자리의 접촉 그림자. 책 상자 안 바닥면 자리에 눕혀 두어 비스듬히 돌린 책의 바닥 모양을
	 * 그대로 따른다. 앞뒤로 --spread만큼 넓혀 책등 앞 판 윗면에 그림자가 번진다. 왼쪽으로는 넓히지 않아 먼저 그린 왼쪽 책의
	 * 책등을 덮지 않고, 오른쪽으로 넓힌 부분은 오른쪽 책이 덮거나 맨 오른쪽 책의 앞표지 밑에 깔린다.
	 */
	.floor-shadow {
		--spread: 7px;
		top: calc((var(--height) - var(--depth)) / 2 - var(--spread));
		width: calc(var(--thickness) + var(--spread));
		height: calc(var(--depth) + 2 * var(--spread));
		transform: rotateX(90deg) translateZ(calc(var(--height) / -2));
		background: linear-gradient(
			180deg,
			transparent,
			rgb(10 5 0 / 0.75) var(--spread),
			rgb(10 5 0 / 0.75) calc(100% - var(--spread)),
			transparent
		);
		mask-image: linear-gradient(90deg, black calc(100% - var(--spread)), transparent);
		pointer-events: none;
		transition: opacity var(--pull-motion);
	}
	.armarium-book.pulled .floor-shadow {
		opacity: 0;
	}

	/* 동작 줄이기를 켜면 책을 돌리고 밀어내는 움직임 없이 바뀐 모습을 바로 보여 주고, 꺼낸 책만 짧게 나타나게 한다. */
	@media (prefers-reduced-motion: reduce) {
		.armarium-book-slot,
		.armarium-book-slot::before,
		.armarium-book,
		.favorite-ribbon,
		.floor-shadow {
			transition: none;
		}
		.armarium-book-slot.pulled {
			animation: armarium-pulled-fade 0.2s ease-out;
		}
	}
	@keyframes armarium-pulled-fade {
		from {
			opacity: 0;
		}
	}
</style>
