<script lang="ts">
	import type { StableId, TurnOrderDisplayItem, ViewerTurnOrderDisplayItem } from '#lib/challenge';
	import { flip } from 'svelte/animate';
	import TurnOrderItem from './TurnOrderItem.svelte';
	import { getTurnMotionParameters } from './turn-motion';

	interface Props {
		/** Ordered turn and Spawn entries to display. Filtering remains the caller's responsibility. */
		items: readonly (TurnOrderDisplayItem | ViewerTurnOrderDisplayItem)[];
		/** Optional handler for changing a creature's visibility; omitted for read-only lists. */
		onVisibilityChange?: (creatureId: StableId, isHidden: boolean) => void;
	}

	let { items, onVisibilityChange }: Props = $props();
</script>

<ol aria-label="Generated turn order" class="turn-order-list">
	{#each items as item, index (item.kind === 'turn' ? item.turnId : 'spawn')}
		<li
			animate:flip={getTurnMotionParameters()}
			aria-current={index === 0 ? 'step' : undefined}
			aria-label={index === 0
				? `Current turn: ${item.kind === 'spawn' ? 'Spawn' : item.display.label}`
				: undefined}
		>
			<TurnOrderItem {item} {onVisibilityChange} isCurrent={index === 0} />
		</li>
	{/each}
</ol>

<style>
	.turn-order-list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
		margin-block: 16px 24px;
		padding: 0;
		list-style: none;
	}

	.turn-order-list > :first-child {
		width: 100%;
	}

	.turn-order-list > :not(:first-child) {
		width: 100%;
		justify-self: center;
	}

	@media (min-width: 760px) {
		.turn-order-list > :not(:first-child) {
			width: 75%;
		}
	}
</style>
