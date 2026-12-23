<script lang="ts">
	import type { FactionMarker as FactionMarkerName } from '#lib/challenge';
	import type { InitiativeRollMode } from '#lib/data';
	import { ActionControl, Card, NumberInput, FactionMarker, FactionTone } from '#lib/components';

	interface Props {
		title: string;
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

<div class="initiative-card-tone">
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
			validationCount={isInvalid || isResultMissing ? 1 : 0}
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
						<div class="initiative-roll-controls">
							<output class="initiative-result">
								<span class="initiative-result-value">Initiative: {result ?? ''}</span>
								<span class="initiative-result-reservation" aria-hidden="true">
									Initiative: 00
								</span>
							</output>
							<!-- One button for both states, so a keyboard user's focus survives the first roll. -->
							<div class="initiative-roll-button-slot">
								<ActionControl
									aria-label={result === undefined
										? `Roll initiative for ${title}`
										: `Reroll initiative for ${title}`}
									disabled={!canRoll || isRollLocked}
									message={isResultMissing
										? { kind: 'invalid', message: 'Initiative result is required.' }
										: undefined}
									onclick={onRoll}
								>
									<svg class="initiative-roll-icon" viewBox="0 0 20 20" aria-hidden="true">
										{#if result === undefined}
											<rect x="3" y="3" width="14" height="14" rx="3" />
											<g>
												<circle cx="7" cy="7" r="1.1" />
												<circle cx="13" cy="7" r="1.1" />
												<circle cx="10" cy="10" r="1.1" />
												<circle cx="7" cy="13" r="1.1" />
												<circle cx="13" cy="13" r="1.1" />
											</g>
										{:else}
											<path d="M16 7a6.5 6.5 0 1 0 .2 5M16 3v4h-4" />
										{/if}
									</svg>
									<span class="initiative-roll-label">
										<span>{result === undefined ? 'Roll' : 'Reroll'}</span>
										<span class="initiative-roll-label-reservation" aria-hidden="true">
											Reroll
										</span>
									</span>
								</ActionControl>
							</div>
						</div>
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
		overflow-wrap: anywhere;
	}

	.initiative-field {
		min-width: 0;
	}

	.app-initiative-turn {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.initiative-roll-controls {
		display: flex;
		flex: 1 1 auto;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.initiative-result {
		display: grid;
		font-variant-numeric: tabular-nums;
	}

	.initiative-result > span {
		grid-area: 1 / 1;
	}

	.initiative-result-reservation,
	.initiative-roll-label-reservation {
		visibility: hidden;
	}

	.initiative-roll-button-slot {
		flex: 0 0 auto;
		margin-inline-start: auto;
	}

	.initiative-roll-icon {
		width: 16px;
		height: 16px;
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.initiative-roll-icon g {
		fill: currentColor;
		stroke: none;
	}

	.initiative-roll-label {
		display: grid;
	}

	.initiative-roll-label > span {
		grid-area: 1 / 1;
	}

	.app-initiative-turn p {
		flex: 1 0 100%;
		margin: 0;
	}
</style>
