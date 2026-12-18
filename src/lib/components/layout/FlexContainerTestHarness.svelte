<script lang="ts">
	import { FlexContainer } from '#lib/components';
	import type { CssLength } from '../turn-order/css-length';

	interface Props {
		minItemWidth?: CssLength;
		gap?: CssLength;
		isHeightOptimized?: boolean;
	}

	let { minItemWidth = '10rem', gap = '16px', isHeightOptimized = true }: Props = $props();
</script>

<FlexContainer {minItemWidth} {gap} {isHeightOptimized}>
	<button data-item="first">First</button>
	<article data-item="second">Second</article>
	<button data-item="long">Long</button>
	<button data-item="styled" style="flex: 2 0 4rem; min-width: 6rem">Styled</button>
</FlexContainer>
