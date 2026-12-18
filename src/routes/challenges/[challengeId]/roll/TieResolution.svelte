<script lang="ts">
	import { tick } from 'svelte';
	import { FACTION_COLORS, type StableId, type TurnDisplay } from '#lib/challenge';
	import {
		UiButton,
		ButtonGroup,
		ButtonGroupItem,
		Card,
		FactionTone,
		Section,
		attributeStep,
		shrinkOnOverflow
	} from '#lib/components';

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
	<div class="ties">
		<Section title="Initiative ties" headingLevel="h2" persistenceKey="roll-ties">
			<p>Order turns in the same faction that have equal initiative.</p>
			{#each groups as group, groupIndex (group.join())}
				{@const decision = decisionFor(group)}
				{@const order = decision ?? group}
				{@const faction = turnDisplayLookup.get(group[0])?.faction}
				{@const factionColor = FACTION_COLORS.find((color) => color.value === faction?.color)}
				<div class="tie-card">
					<FactionTone activeColor={factionColor?.hex} dimmedColor={factionColor?.dimmedHex}>
						<Card
							class="faction-card"
							spacing="compact"
							isCollapsible
							isBodyBesideActionGroup
							bodyAriaLabel={`Tie ${groupIndex + 1} resolution`}
							isAccented={factionColor !== undefined}
							accentColor={factionColor?.hex}
						>
							<div
								class="tie-group"
								role="group"
								aria-label={`Tie ${groupIndex + 1}`}
								tabindex="-1"
								data-tie-group
								data-confirm-short={undefined}
								data-confirm-icon-only={undefined}
								data-move-labels-hidden={undefined}
								use:shrinkOnOverflow={{
									steps: [
										attributeStep('data-move-labels-hidden'),
										attributeStep('data-confirm-short'),
										attributeStep('data-confirm-icon-only')
									]
								}}
							>
								<div class="tie-content">
									{#if decision}
										<p>Ordered</p>
									{/if}
									<ol aria-label={`Tie ${groupIndex + 1} order`}>
										{#each order as turnId, index (turnId)}
											<li>
												<span>{label(turnId)}</span>
												<ButtonGroup>
													<ButtonGroupItem>
														<UiButton
															size="small"
															disabled={index === 0}
															aria-label={`Move ${label(turnId)} earlier`}
															data-tie-move="earlier"
															data-tie-turn={turnId}
															onclick={(event) => move(order, index, -1, event.currentTarget)}
														>
															<svg class="tie-icon" viewBox="0 0 24 24" aria-hidden="true">
																<path d="M12 19V5m-6 6 6-6 6 6" />
															</svg>
															<span class="tie-move-label" aria-hidden="true">Up</span>
														</UiButton>
													</ButtonGroupItem>
													<ButtonGroupItem>
														<UiButton
															size="small"
															disabled={index === order.length - 1}
															aria-label={`Move ${label(turnId)} later`}
															data-tie-move="later"
															data-tie-turn={turnId}
															onclick={(event) => move(order, index, 1, event.currentTarget)}
														>
															<svg class="tie-icon" viewBox="0 0 24 24" aria-hidden="true">
																<path d="M12 5v14m-6-6 6 6 6-6" />
															</svg>
															<span class="tie-move-label" aria-hidden="true">Down</span>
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
										<svg class="tie-icon" viewBox="0 0 24 24" aria-hidden="true">
											<path d="m5 12 4 4L19 6" />
										</svg>
										<span class="confirm-label-full" aria-hidden="true">
											Confirm default order
										</span>
										<span class="confirm-label-short" aria-hidden="true">Confirm</span>
									</UiButton>
								</div>
							</div>
						</Card>
					</FactionTone>
				</div>
			{/each}
		</Section>
	</div>
{/if}

<style>
	.ties {
		margin-block: 16px;
	}
	.tie-card {
		width: fit-content;
		max-width: 100%;
		margin-block: 12px;
	}
	.tie-group {
		min-width: 0;
	}
	.tie-group ol {
		margin-block-start: 0;
		padding-inline-start: 16px;
	}
	.tie-content > p {
		margin-block-start: 0;
	}
	.tie-move-label,
	.confirm-label-full,
	.confirm-label-short {
		white-space: nowrap;
	}
	.confirm-label-short {
		display: none;
	}
	.tie-group[data-confirm-short] .confirm-label-full {
		display: none;
	}
	.tie-group[data-confirm-short] .confirm-label-short {
		display: inline;
	}
	.tie-group[data-confirm-icon-only] .confirm-label-full,
	.tie-group[data-confirm-icon-only] .confirm-label-short {
		display: none;
	}
	.tie-group[data-move-labels-hidden] .tie-move-label {
		display: none;
	}
	.tie-group li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 8px;
	}
	.tie-icon {
		width: 16px;
		height: 16px;
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
