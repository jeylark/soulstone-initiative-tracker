<script lang="ts">
	import type { FactionMarker as FactionMarkerName, InitiativeRollMode } from '#lib/challenge';
	import { UiButton, Card, NumberInput, FactionMarker, FactionTone } from '#lib/components';

	interface Props {
		title: string;
		/** Stable identity that keeps the collapsed state across reloads. Omit to start expanded. */
		persistenceKey?: string;
		mode: InitiativeRollMode;
		factionColor: string | undefined;
		/** Dimmed background tint for the faction. */
		factionDimmedColor?: string;
		/** Fixed marker associated with the faction. */
		factionMarker?: FactionMarkerName;
		result: number | undefined;
		inputValue: string;
		isInvalid: boolean;
		/** Whether generation reported this turn as missing an initiative result. */
		isResultRequired: boolean;
		/** Whether the initiative stat allows an app roll. */
		canRoll: boolean;
		/** Whether the manual field is read-only. */
		isInputLocked: boolean;
		/** Whether rolling or rerolling is not allowed. */
		isRollLocked: boolean;
		onInput: (value: string) => void;
		onRoll: () => void;
	}

	let {
		title,
		persistenceKey,
		mode,
		factionColor,
		factionDimmedColor,
		factionMarker,
		result,
		inputValue,
		isInvalid,
		isResultRequired,
		canRoll,
		isInputLocked,
		isRollLocked,
		onInput,
		onRoll
	}: Props = $props();
	let label = $derived(`Initiative for ${title}`);
	let hasWarning = $derived(result !== undefined && result > 18);
	let isManualInputEmptyAndRequired = $derived(
		isResultRequired && result === undefined && inputValue.trim() === ''
	);
	let isResultMissing = $derived(isResultRequired && result === undefined);
</script>

<div class="initiative-card-tone" class:initiative-card-tone--app={mode === 'app'}>
	<FactionTone activeColor={factionColor} dimmedColor={factionDimmedColor}>
		{#if factionMarker}
			<span class="initiative-faction-marker"><FactionMarker marker={factionMarker} /></span>
		{/if}
		<Card
			{title}
			headingLevel="h4"
			headerSize="small"
			spacing="compact"
			class={`faction-card ${factionMarker ? 'faction-card--has-marker' : ''}`}
			isCollapsible
			validationCount={isInvalid || isResultMissing ? 1 : 0}
			{persistenceKey}
			isAccented
			accentColor={factionColor}
			isContentSized
		>
			<div class="initiative-field">
				{#if mode === 'manual'}
					<NumberInput
						label="Initiative"
						digits={2}
						aria-label={label}
						min={0}
						step={1}
						{hasWarning}
						warningMessage={hasWarning ? 'Initiative is above 18.' : undefined}
						isInvalid={isInvalid || isManualInputEmptyAndRequired}
						disabled={isInputLocked}
						invalidMessage={isInvalid
							? 'Enter a non-negative whole number.'
							: isManualInputEmptyAndRequired
								? 'Initiative result is required.'
								: undefined}
						value={inputValue}
						oninput={(event) => onInput(event.currentTarget.value)}
					/>
				{:else}
					<div class="app-initiative-turn">
						{#if result !== undefined}
							<output>Initiative result: {result}</output>
						{/if}
						<!-- One button for both states, so a keyboard user's focus survives the first roll. -->
						<UiButton
							aria-label={result === undefined
								? `Roll initiative for ${title}`
								: `Reroll initiative for ${title}`}
							disabled={!canRoll || isRollLocked}
							isInvalid={isResultMissing}
							invalidMessage={isResultMissing ? 'Initiative result is required.' : undefined}
							onclick={onRoll}
						>
							{result === undefined ? 'Roll' : 'Reroll'}
						</UiButton>
						{#if !canRoll}
							<p role="status">Cannot roll because the initiative stat is missing or invalid.</p>
						{/if}
					</div>
				{/if}
			</div>
		</Card>
	</FactionTone>
</div>

<style>
	.initiative-faction-marker {
		position: absolute;
		z-index: 1;
		top: 7px;
		left: 8px;
		color: var(--faction-active);
		font-size: 15px;
	}

	.initiative-card-tone {
		flex: 1 1 8rem;
		min-width: min(8rem, 100%);
		max-width: 100%;
		container-type: inline-size;
	}

	.initiative-card-tone--app {
		overflow-wrap: anywhere;
	}

	.initiative-field {
		min-width: 0;
	}

	.app-initiative-turn {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 8px;
	}

	.app-initiative-turn p {
		grid-column: 1 / -1;
		margin: 0;
	}

	@container (max-width: 16rem) {
		.app-initiative-turn {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
