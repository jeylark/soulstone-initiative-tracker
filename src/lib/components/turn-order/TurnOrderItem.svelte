<script lang="ts">
	import type { StableId } from '#lib/data';
	import type { TurnOrderDisplayItem, ViewerTurnOrderDisplayItem } from '#lib/challenge';
	import { FACTION_COLORS } from '#lib/challenge';
	import {
		Card,
		CheckboxInput,
		createFontSizeFitter,
		FactionMarker,
		FactionTone
	} from '#lib/components';

	interface Props {
		/** Turn or Spawn data to render as a card. */
		item: TurnOrderDisplayItem | ViewerTurnOrderDisplayItem;
		/** Whether this is the current turn. */
		isCurrent?: boolean;
		/** Use a larger text scale for viewing at a distance. */
		isLargeText?: boolean;
		/** Called with the creature ID and new hidden state when its checkbox changes. Omit to render read-only. */
		onVisibilityChange?: (creatureId: StableId, isHidden: boolean) => void;
	}

	let { item, isCurrent = false, isLargeText = false, onVisibilityChange }: Props = $props();
	let factionColor = $derived(
		item.kind === 'turn' && item.display.faction
			? FACTION_COLORS.find((color) => color.value === item.display.faction?.color)
			: undefined
	);
	let visibilityControl = $derived.by(() => {
		if (!onVisibilityChange || item.kind !== 'turn' || !('creature' in item.display)) {
			return undefined;
		}

		const creatureId = item.display.creature.id;
		const creatureName = item.display.creatureName;
		const isHidden = item.display.isHidden;
		const handleVisibilityChange = onVisibilityChange;

		return {
			creatureName,
			isHidden,
			handleChange: (isHidden: boolean) => handleVisibilityChange(creatureId, isHidden)
		};
	});

	const fitText = createFontSizeFitter('1.25rem', '5vw', '2rem');
	const fitLargeText = createFontSizeFitter('1.5rem', '6vw', '2.5rem');

	function fitName(node: HTMLElement, isLarge: boolean) {
		let fit = (isLarge ? fitLargeText : fitText)(node);
		return {
			update(isNextLarge: boolean) {
				fit?.destroy?.();
				fit = (isNextLarge ? fitLargeText : fitText)(node);
			},
			destroy() {
				fit?.destroy?.();
			}
		};
	}
</script>

<FactionTone
	class={item.kind === 'spawn'
		? 'spawn-card-tone'
		: `turn-order-card-tone ${item.display.isHidden ? 'is-hidden' : ''}`}
	{isCurrent}
	activeColor={factionColor?.hex}
	dimmedColor={factionColor?.dimmedHex}
	activeTextColor={factionColor?.textHex}
>
	{#if item.kind === 'spawn'}
		<Card
			spacing="compact"
			class="turn-order-card faction-card"
			headerSize={isLargeText ? 'large' : 'medium'}
			hasReservedTitleSpace
		>
			{#if isCurrent}
				<span class="turn-order-now">Now<span class="visually-hidden">: Current turn</span></span>
			{/if}
			<p
				class="turn-order-creature-name"
				class:turn-order-creature-name--large={isLargeText}
				use:fitName={isLargeText}
			>
				Spawn
			</p>
			<div class="turn-order-card-details" aria-hidden="true"></div>
		</Card>
	{:else}
		{#if factionColor}
			<span
				class="turn-order-faction-marker"
				class:is-current={isCurrent && !item.display.isHidden}
			>
				<FactionMarker marker={factionColor.marker} />
			</span>
		{/if}
		<Card
			title={item.display.faction?.name ?? 'Unknown faction'}
			headingLevel="h2"
			headerSize={isLargeText ? 'large' : 'medium'}
			spacing="compact"
			class={`turn-order-card faction-card ${factionColor ? 'faction-card--has-marker' : ''}`}
			isAccented
			accentColor={factionColor?.hex}
			isMuted={item.display.isHidden}
		>
			{#if isCurrent}
				<span class="turn-order-now">Now<span class="visually-hidden">: Current turn</span></span>
			{/if}
			<div class="turn-order-card-content" class:turn-order-card-content--large={isLargeText}>
				<p
					class="turn-order-creature-name"
					class:turn-order-creature-name--large={isLargeText}
					use:fitName={isLargeText}
				>
					{item.display.label}
				</p>
				<div>
					<div class="turn-order-card-details">
						{#if item.initiative !== undefined}
							<span
								class="turn-order-initiative"
								class:turn-order-initiative--large={isLargeText}
								data-reserved-text={`Initiative: ${item.initiative}`}
							>
								<span class="turn-order-initiative-text">
									<span class="turn-order-initiative-label">Initiative:</span>
									<span class="turn-order-initiative-value" class:is-current={isCurrent}>
										{item.initiative}
									</span>
								</span>
							</span>
						{/if}
					</div>
					{#if visibilityControl}
						<div class="turn-order-visibility">
							<CheckboxInput
								label="Hidden"
								aria-label={`Hidden from viewers: ${visibilityControl.creatureName}`}
								checked={visibilityControl.isHidden}
								onchange={(event) => visibilityControl?.handleChange(event.currentTarget.checked)}
							/>
						</div>
					{/if}
				</div>
			</div>
		</Card>
	{/if}
</FactionTone>

<style>
	.turn-order-faction-marker {
		position: absolute;
		z-index: 1;
		top: 7px;
		left: 8px;
		color: var(--faction-active);
		font-size: 17px;
	}

	.turn-order-faction-marker.is-current {
		color: var(--faction-active-text);
		background: var(--faction-active);
	}

	.turn-order-now {
		display: inline-block;
		padding: 2px 8px;
		clip-path: polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px);
		color: var(--color-surface);
		background: var(--color-foreground);
		font-size: 0.75rem;
		font-weight: 700;
	}

	.turn-order-visibility {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin-top: 12px;
	}

	.turn-order-card-details {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.turn-order-creature-name {
		margin: 0 0 8px;
		font-weight: 700;
		line-height: 1.15;
		white-space: nowrap;
		overflow: hidden;
		font-size: clamp(1.25rem, 5vw, 2rem);
	}

	/* The hidden body-text copy fixes the box to the size of plain "Initiative: N", so the emphasized
	   value takes no width from the name and no height from the card. */
	.turn-order-initiative {
		display: grid;
		white-space: nowrap;
	}

	.turn-order-initiative::before {
		content: attr(data-reserved-text) / '';
		grid-area: 1 / 1;
		visibility: hidden;
		font-size: 1rem;
		font-weight: 400;
		line-height: 1.375rem;
	}

	.turn-order-initiative-text {
		grid-area: 1 / 1;
		align-self: center;
		display: flex;
		align-items: baseline;
		gap: 0.25em;
		line-height: 1;
	}

	.turn-order-initiative-label {
		font-size: 0.875rem;
	}

	.turn-order-initiative-value {
		font-size: 1rem;
		font-weight: 400;
	}

	.turn-order-initiative-value.is-current {
		font-size: 1.375rem;
		font-weight: 800;
	}

	.turn-order-card-content {
		display: flex;
		flex-direction: row;
		justify-content: space-between;
	}

	.turn-order-card-content--large {
		gap: 12px;
	}

	.turn-order-creature-name--large {
		min-width: 0;
		white-space: normal;
		overflow-wrap: anywhere;
		overflow: visible;
		font-size: clamp(1.5rem, 6vw, 2.5rem);
		line-height: 1.3;
	}

	.turn-order-initiative--large::before {
		font-size: 1.25rem;
		line-height: 1.75rem;
	}

	.turn-order-initiative--large .turn-order-initiative-label {
		font-size: 1rem;
	}

	.turn-order-initiative--large .turn-order-initiative-value {
		font-size: 1.25rem;
	}

	.turn-order-initiative--large .turn-order-initiative-value.is-current {
		font-size: 1.75rem;
	}
</style>
