<script lang="ts">
	import type { ValidationIssue } from '#lib/challenge';
	import { DEFAULT_FAIRNESS_WEIGHT } from '#lib/challenge';
	import { FormGroup, RangeInput, Section, TextInput, ActionControl } from '#lib/components';
	import { countInlineIssues, issueMessage } from '#routes/challenges';

	interface Props {
		name: string;
		fairnessWeight: number;
		isDisabled: boolean;
		setupIssues: readonly ValidationIssue[];
		onNameChange: (name: string) => void;
		onFairnessWeightChange: (weight: number) => void;
	}

	let {
		name,
		fairnessWeight,
		isDisabled,
		setupIssues,
		onNameChange,
		onFairnessWeightChange
	}: Props = $props();
	// Only the weight at mount (after load) decides the initial visibility; later edits keep the input shown.
	// svelte-ignore state_referenced_locally
	let isFairnessWeightShown = $state(fairnessWeight !== DEFAULT_FAIRNESS_WEIGHT);
	let nameError = $derived(issueMessage(setupIssues, '$.name'));
	let fairnessWeightError = $derived(issueMessage(setupIssues, '$.fairnessWeight'));

	function getFairnessDescription(weight: number): string {
		if (weight === 0) return 'Pure initiative ordering.';
		if (weight < 2) return 'Initiative remains the main influence on turn order.';
		if (weight < 4) return 'Initiative and faction balance have similar influence.';
		if (weight < 10) return 'Faction balance has a stronger influence than initiative.';
		return 'Turn order approaches a proportional round-robin across factions.';
	}
</script>

<Section
	title="Challenge settings"
	headingLevel="h2"
	persistenceKey="setup-challenge-settings"
	validationCount={countInlineIssues(setupIssues, ['$.name', '$.fairnessWeight'])}
>
	<fieldset class="settings" disabled={isDisabled}>
		<legend class="visually-hidden" data-visually-hidden>Challenge settings</legend>
		<FormGroup class="settings-fields">
			<TextInput
				label="Challenge name"
				value={name}
				autocomplete="off"
				isInvalid={nameError !== undefined}
				invalidMessage={nameError}
				oninput={(event) => onNameChange(event.currentTarget.value)}
			/>
			{#if isFairnessWeightShown}
				<RangeInput
					label="Fairness weight"
					id="fairness-weight"
					numberClass="fairness-weight-input"
					numberStyle="width:100%;font-variant-numeric:tabular-nums;text-align:right;"
					value={fairnessWeight}
					min={0}
					max={10}
					step={0.01}
					numberMin={0}
					numberStep="any"
					isInvalid={fairnessWeightError !== undefined}
					invalidMessage={fairnessWeightError}
					onSliderInput={(event) => onFairnessWeightChange(event.currentTarget.valueAsNumber)}
					onNumberInput={(event) => {
						const weight = event.currentTarget.valueAsNumber;
						if (Number.isFinite(weight)) onFairnessWeightChange(weight);
					}}
				>
					{#snippet description()}
						<p class="fairness-description" aria-live="polite">
							{getFairnessDescription(fairnessWeight)}
						</p>
					{/snippet}
				</RangeInput>
			{:else}
				<div class="fairness-action">
					<div class="fairness-action-button">
						<ActionControl onclick={() => (isFairnessWeightShown = true)}>
							Set Fairness Weight (advanced)
						</ActionControl>
					</div>
				</div>
			{/if}
		</FormGroup>
	</fieldset>
</Section>

<style>
	.settings {
		--form-group-min-column-width: 256px;
		--form-group-column-gap: 24px;

		min-inline-size: 0;
		margin: 0;
		border: 0;
		padding: 0;
		background: transparent;
	}

	.fairness-action {
		display: grid;
		grid-row: span 3;
		grid-template-rows: subgrid;
		min-width: 0;
	}

	.fairness-action-button {
		grid-row: 2;
		align-self: center;
		justify-self: start;
	}

	.fairness-description {
		margin: 0;
		font-size: 13px;
	}
</style>
