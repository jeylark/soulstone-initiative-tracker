<script lang="ts">
	import { tick } from 'svelte';
	import { FACTION_COLORS, type TurnDisplay } from '#lib/challenge';
	import { type StableId } from '#lib/data';
	import {
		ActionControl,
		ActionControlGroup,
		ActionControlGroupItem,
		Card,
		FactionTone,
		attributeStep,
		shrinkOnOverflow
	} from '#lib/components';
	import { type MouseEventHandler } from 'svelte/elements';

	interface Props {
		/** Turn IDs in this tie group. */
		group: readonly StableId[];
		/** One-based number used in accessible names. */
		groupNumber: number;
		/** Order chosen for this tie, if one has been saved. */
		decision?: readonly StableId[];
		turnDisplayLookup: ReadonlyMap<StableId, TurnDisplay>;
		/** Called with the group's turn IDs in the chosen play order. */
		onDecide: (order: readonly StableId[]) => void;
	}
	//
	let { group, groupNumber, decision, turnDisplayLookup, onDecide }: Props = $props();
	let order = $derived(decision ?? group);
	let faction = $derived(turnDisplayLookup.get(group[0])?.faction);
	let factionColor = $derived(FACTION_COLORS.find((color) => color.value === faction?.color));

	function label(turnId: StableId): string {
		return turnDisplayLookup.get(turnId)?.label ?? 'Unknown turn';
	}

	/** Finds the tie group element that contains a control. */
	function groupOf(control: HTMLElement): HTMLElement | null {
		return control.closest<HTMLElement>('[data-tie-group]');
	}

	async function move(index: number, offset: -1 | 1, control: HTMLElement): Promise<void> {
		const groupElement = groupOf(control);
		const turnId = order[index];
		const next = [...order];
		[next[index], next[index + offset]] = [next[index + offset], next[index]];
		onDecide(next);

		await tick();
		const buttons = [
			...(groupElement?.querySelectorAll<HTMLButtonElement>('[data-tie-move]') ?? [])
		].filter((button) => button.dataset['tieTurn'] === turnId);
		const wanted = offset === 1 ? 'later' : 'earlier';
		const preferred = buttons.find((button) => button.dataset['tieMove'] === wanted);
		const target =
			preferred && !preferred.disabled ? preferred : buttons.find((button) => !button.disabled);
		target?.focus();
	}

	async function confirmOrder(control: HTMLElement): Promise<void> {
		const groupElement = groupOf(control);
		onDecide(order);

		await tick();
		groupElement?.focus();
	}
	const onClickConfirm: MouseEventHandler<HTMLButtonElement> = (event) =>
		confirmOrder(event.currentTarget);
</script>

<div class="tie-card">
	<FactionTone activeColor={factionColor?.hex} dimmedColor={factionColor?.dimmedHex}>
		<Card
			class="faction-card"
			spacing="compact"
			isCollapsible
			isBodyBesideActionGroup
			bodyAriaLabel={`Tie ${groupNumber} resolution`}
			isAccented={factionColor !== undefined}
			accentColor={factionColor?.hex}
		>
			<div
				class="tie-group"
				role="group"
				aria-label={`Tie ${groupNumber}`}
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

					<ol aria-label={`Tie ${groupNumber} order`}>
						{#each order as turnId, index (turnId)}
							{@const onClickUp:MouseEventHandler<HTMLButtonElement>=(event) => move(index, -1, event.currentTarget)}
							{@const onClickDown: MouseEventHandler<HTMLButtonElement> = (event) => move(index, 1, event.currentTarget)}
							<li>
								<span>{label(turnId)}</span>
								<ActionControlGroup>
									<ActionControlGroupItem>
										<ActionControl
											size="small"
											disabled={index === 0}
											aria-label={`Move ${label(turnId)} earlier`}
											data-tie-move="earlier"
											data-tie-turn={turnId}
											onclick={onClickUp}
										>
											<svg class="tie-icon" viewBox="0 0 24 24" aria-hidden="true">
												<path d="M12 19V5m-6 6 6-6 6 6" />
											</svg>
											<span class="tie-move-label" aria-hidden="true">Up</span>
										</ActionControl>
									</ActionControlGroupItem>
									<ActionControlGroupItem>
										<ActionControl
											size="small"
											disabled={index === order.length - 1}
											aria-label={`Move ${label(turnId)} later`}
											data-tie-move="later"
											data-tie-turn={turnId}
											onclick={onClickDown}
										>
											<svg class="tie-icon" viewBox="0 0 24 24" aria-hidden="true">
												<path d="M12 5v14m-6-6 6 6 6-6" />
											</svg>
											<span class="tie-move-label" aria-hidden="true">Down</span>
										</ActionControl>
									</ActionControlGroupItem>
								</ActionControlGroup>
							</li>
						{/each}
					</ol>
					<ActionControl
						disabled={!!decision}
						aria-label={`Confirm default order for tie ${groupNumber}`}
						onclick={onClickConfirm}
					>
						<svg class="tie-icon" viewBox="0 0 24 24" aria-hidden="true">
							<path d="m5 12 4 4L19 6" />
						</svg>
						<span class="confirm-label-full" aria-hidden="true">Confirm default order</span>
						<span class="confirm-label-short" aria-hidden="true">Confirm</span>
					</ActionControl>
				</div>
			</div>
		</Card>
	</FactionTone>
</div>

<style>
	.tie-card {
		width: fit-content;
		max-width: 100%;
		margin-block: 12px;
	}
	.tie-group {
		min-width: 0;
		--action-control-group-gap: 4px;
	}
	.tie-group ol {
		margin-block-start: 0;
		padding-inline-start: 8px;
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
