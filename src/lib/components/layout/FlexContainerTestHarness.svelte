<script lang="ts">
	import { FlexContainer } from '#lib/components';
	import { type CssLength } from '../turn-order';

	interface Props {
		class?: string;
		minItemWidth?: CssLength;
		minItemWidthProbeSelector?: string;
		gap?: CssLength;
	}

	let {
		class: className = '',
		minItemWidth = '10rem',
		minItemWidthProbeSelector,
		gap = '16px'
	}: Props = $props();
</script>

<FlexContainer class={className} {minItemWidth} {minItemWidthProbeSelector} {gap}>
	<button data-item="first">First</button>
	<article data-item="second">Second</article>
	<button data-item="long">Long</button>
	<button data-item="styled" style="flex: 2 0 4rem; min-width: 6rem; padding: 10px 11px">
		<span data-width-probe>Styled</span>
	</button>
</FlexContainer>
