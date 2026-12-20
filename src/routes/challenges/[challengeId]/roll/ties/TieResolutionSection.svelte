<script lang="ts">
	import { type StableId } from '#lib/data';
	import { type TurnDisplay } from '#lib/challenge';
	import { Section } from '#lib/components';
	import TieResolutionCard from './tie-resolution-card';

	interface Props {
		/** Every current group of tied same-faction turns. */
		groups: readonly (readonly StableId[])[];
		/** Orders the DM has already chosen. */
		decisions: readonly (readonly StableId[])[];
		turnDisplayLookup: ReadonlyMap<StableId, TurnDisplay>;
		/** Called with a group's turn IDs in the chosen play order. */
		onDecide: (order: readonly StableId[]) => void;
	}

	let { groups, decisions, turnDisplayLookup, onDecide }: Props = $props();

	function decisionFor(group: readonly StableId[]): readonly StableId[] | undefined {
		return decisions.find(
			(decision) =>
				decision.length === group.length && decision.every((turnId) => group.includes(turnId))
		);
	}
</script>

{#if groups.length > 0}
	<div class="ties">
		<Section title="Initiative ties" headingLevel="h2" persistenceKey="roll-ties">
			<p>Order turns in the same faction that have equal initiative.</p>
			{#each groups as group, groupIndex (group.join())}
				{@const decision = decisionFor(group)}
				<TieResolutionCard
					{group}
					groupNumber={groupIndex + 1}
					{decision}
					{turnDisplayLookup}
					{onDecide}
				/>
			{/each}
		</Section>
	</div>
{/if}

<style>
	.ties {
		margin-block: 16px;
	}
</style>
