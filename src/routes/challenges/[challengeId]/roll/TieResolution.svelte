<script lang="ts">
	import { tick } from 'svelte';
	import type { StableId, TurnDisplay } from '#lib/challenge';
	import { UiButton, ButtonGroup, ButtonGroupItem, Card } from '#lib/components';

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

	function label(turnId: StableId): string {
		return turnDisplayLookup.get(turnId)?.label ?? 'Unknown turn';
	}

	/** Finds the tie group element that contains a control. */
	function groupOf(control: HTMLElement): HTMLElement | null {
		return control.closest<HTMLElement>('[data-tie-group]');
	}

	async function move(
		order: readonly StableId[],
		index: number,
		offset: -1 | 1,
		control: HTMLElement
	): Promise<void> {
		const group = groupOf(control);
		const turnId = order[index];
		const next = [...order];
		[next[index], next[index + offset]] = [next[index + offset], next[index]];
		onDecide(next);

		// Reordering moves the list item in the DOM, which drops focus. Return it to the moved
		// turn, using the opposite control when the turn reached the end of the list.
		await tick();
		const buttons = [
			...(group?.querySelectorAll<HTMLButtonElement>('[data-tie-move]') ?? [])
		].filter((button) => button.dataset['tieTurn'] === turnId);
		const wanted = offset === 1 ? 'later' : 'earlier';
		const preferred = buttons.find((button) => button.dataset['tieMove'] === wanted);
		const target = preferred && !preferred.disabled ? preferred : buttons.find((b) => !b.disabled);
		target?.focus();
	}

	async function confirmOrder(order: readonly StableId[], control: HTMLElement): Promise<void> {
		const group = groupOf(control);
		onDecide(order);

		// The confirm button disables itself, which drops focus. Keep it on the tie group.
		await tick();
		group?.focus();
	}
</script>

{#if groups.length > 0}
	<!-- The Card already provides the named "Initiative ties" region. -->
	<div class="ties">
		<Card title="Initiative ties" headingLevel="h2" isCollapsible persistenceKey="roll-ties">
			<p>Order turns in the same faction that have equal initiative.</p>
			{#each groups as group, groupIndex (group.join())}
				{@const decision = decisionFor(group)}
				{@const order = decision ?? group}
				<div
					class="tie-group"
					role="group"
					aria-label={`Tie ${groupIndex + 1}`}
					tabindex="-1"
					data-tie-group
				>
					<p>{decision ? 'Ordered' : 'Needs ordering'}</p>
					<ol aria-label={`Tie ${groupIndex + 1} order`}>
						{#each order as turnId, index (turnId)}
							<li>
								<span>{label(turnId)}</span>
								<ButtonGroup>
									<ButtonGroupItem>
										<UiButton
											variant="neutral"
											disabled={index === 0}
											aria-label={`Move ${label(turnId)} earlier`}
											data-tie-move="earlier"
											data-tie-turn={turnId}
											onclick={(event) => move(order, index, -1, event.currentTarget)}
										>
											Up
										</UiButton>
									</ButtonGroupItem>
									<ButtonGroupItem>
										<UiButton
											variant="neutral"
											disabled={index === order.length - 1}
											aria-label={`Move ${label(turnId)} later`}
											data-tie-move="later"
											data-tie-turn={turnId}
											onclick={(event) => move(order, index, 1, event.currentTarget)}
										>
											Down
										</UiButton>
									</ButtonGroupItem>
								</ButtonGroup>
							</li>
						{/each}
					</ol>
					<UiButton
						disabled={!!decision}
						aria-label={`Confirm default order for tie ${groupIndex + 1}`}
						onclick={(event) => confirmOrder(order, event.currentTarget)}
					>
						Confirm default order
					</UiButton>
				</div>
			{/each}
		</Card>
	</div>
{/if}

<style>
	.ties {
		margin-block: 16px;
	}
	.tie-group {
		margin-block: 12px;
	}
</style>
