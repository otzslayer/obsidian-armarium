<script lang="ts" module>
	/**
	 * Obsidian이 쓰는 Lucide 아이콘 가운데 상세 패널이 쓰는 것만 옮겨 둔다. setIcon은 obsidian 모듈이 필요해
	 * 미리보기 빌드에서 쓸 수 없으므로 같은 경로를 직접 그린다.
	 */
	const PATHS = {
		"file-text": [
			"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",
			"M14 2v4a2 2 0 0 0 2 2h4",
			"M10 9H8",
			"M16 13H8",
			"M16 17H8",
		],
		bookmark: ["m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"],
		plus: ["M5 12h14", "M12 5v14"],
		pencil: [
			"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
		],
		"chevron-right": ["m9 18 6-6-6-6"],
	} as const;

	export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
	let { name }: { name: IconName } = $props();
</script>

<!-- 아이콘은 꾸밈이라 화면 읽기 프로그램에서 숨기고, 이름은 아이콘을 담은 버튼에 붙인다. -->
<svg
	class="armarium-icon"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#each PATHS[name] as d (d)}<path {d} />{/each}
</svg>

<style>
	/* Obsidian의 --icon-size와 --icon-stroke를 따라 테마가 고른 아이콘 크기와 굵기를 쓴다. */
	.armarium-icon {
		width: var(--icon-size, 16px);
		height: var(--icon-size, 16px);
		stroke-width: var(--icon-stroke, 2px);
		flex: none;
	}
</style>
