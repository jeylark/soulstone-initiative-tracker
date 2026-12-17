<script lang="ts">
	import type { FactionMarker } from '#lib/challenge';

	interface Props {
		/** Fixed faction marker to render as a decorative icon. */
		readonly marker: FactionMarker;
	}

	let { marker }: Props = $props();

	const paths: Readonly<Record<FactionMarker, string>> = {
		gemstone: 'M3 8 6 3h12l3 5-9 13L3 8Zm3 0 6 10 6-10-2-3H8L6 8Z',
		flame:
			'M12 2c1 4-2 5-2 8-2-1-2-3-2-4-4 3-5 7-3 11 1 3 4 5 7 5s7-2 7-6c0-3-2-6-4-8 0 3-1 4-2 4 1-4 1-7-1-10Z',
		layeredRock: 'm3 7 9-4 9 4-9 4-9-4Zm0 4 9 4 9-4v3l-9 4-9-4v-3Zm0 6 9 4 9-4v2l-9 4-9-4v-2Z',
		droplet: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z',
		flower:
			'M12 3c1-3 5-2 5 1 0 1-.5 2-1 2.5 3-1.5 6 1 5 4-.5 1.5-2 2.5-4 2.5 2 3.5 0 6-3 5-1-.3-1.5-1-2-2-1 3-4.5 4-6 1-.6-1.2 0-2.8 1-4-3.5 0-5-2.7-3.8-5 .8-1.6 2.8-2 4.8-1.5C6 3.5 8.5 1 11 2.5l1 .5Zm0 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
		feather: 'M21 3C11 2 5 7 4 15l4-2-3 4-2 4 3-2 4-4-1 3c7-1 12-6 12-15Z',
		paintbrush: 'M18 2c2-1 4 1 3 3l-7 9-4-4 8-8ZM9 12l4 4c-1 4-3 6-7 6H2c2-2 2-3 2-5 0-3 2-5 5-5Z',
		sun: 'm12 1 2 4 4-2-1 5 5 1-4 3 4 3-5 1 1 5-4-2-2 4-2-4-4 2 1-5-5-1 4-3-4-3 5-1-1-5 4 2 2-4Z'
	};
</script>

<svg
	class="faction-marker"
	data-faction-marker={marker}
	aria-hidden="true"
	focusable="false"
	viewBox="0 0 24 24"
>
	<path d={paths[marker]} fill-rule={marker === 'flower' ? 'evenodd' : undefined} />
</svg>

<style>
	.faction-marker {
		display: inline-block;
		flex: 0 0 1em;
		width: 1em;
		height: 1em;
		fill: currentColor;
		vertical-align: -0.125em;
	}
</style>
