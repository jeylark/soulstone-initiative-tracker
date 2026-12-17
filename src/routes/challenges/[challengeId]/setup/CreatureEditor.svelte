<script lang="ts">
	import type { DeepReadonly } from '#lib';
	import type {
		ChallengeCreature,
		Faction,
		NpcType,
		StableId,
		ValidationIssue
	} from '#lib/challenge';
	import type { TurnEditorChange, TurnTarget } from './challenge-setup-types';
	import { issueMessage } from './issue-messages';
	import TurnEditor from './TurnEditor.svelte';
	import {
		CheckboxInput,
		EntityList,
		FormGroup,
		NumberInput,
		SelectInput,
		TextInput
	} from '#lib/components';

	interface Props {
		creature: DeepReadonly<ChallengeCreature>;
		name: string;
		characterName: string;
		characterInitiativeStat?: number;
		setupIssues: readonly ValidationIssue[];
		issuePath: string;
		npcTypes: readonly NpcType[];
		factions?: readonly Faction[];
		onFactionChange?: (creatureId: StableId, factionId: StableId) => void;
		targetTurns: readonly TurnTarget[];
		siblingCount: (turnId: StableId) => number;
		canManageCreaturesAndTurns: boolean;
		isConfigurable: boolean;
		/** Whether the challenge has a generated turn order, which makes visibility current, not initial. */
		isChallengeRunning: boolean;
		/** Visibility stays editable for locked creatures while a running challenge is edited. */
		isVisibilityConfigurable: boolean;
		isInFaction: boolean;
		isTurnConfigurable: (turnId: StableId) => boolean;
		onVisibilityChange: (creatureId: StableId, isHidden: boolean) => void;
		onNpcTypeChange: (creatureId: StableId, npcTypeId: StableId) => boolean;
		onCharacterNameChange: (creatureId: StableId, name: string) => void;
		onCharacterInitiativeStatChange: (
			creatureId: StableId,
			initiativeStat: number | undefined
		) => void;
		onNpcIdentifierChange: (creatureId: StableId, identifier: string) => void;
		onTurnChange: (
			creatureId: StableId,
			turnId: StableId,
			change: Readonly<TurnEditorChange>
		) => void;
		onAddTurn: (creatureId: StableId) => void;
		onRemoveTurn: (creatureId: StableId, turnId: StableId) => void;
	}

	let {
		creature,
		name,
		characterName,
		characterInitiativeStat,
		setupIssues,
		issuePath,
		npcTypes,
		factions = [],
		onFactionChange,
		targetTurns,
		siblingCount,
		canManageCreaturesAndTurns,
		isConfigurable,
		isChallengeRunning,
		isVisibilityConfigurable,
		isInFaction,
		isTurnConfigurable,
		onVisibilityChange,
		onNpcTypeChange,
		onCharacterNameChange,
		onCharacterInitiativeStatChange,
		onNpcIdentifierChange,
		onTurnChange,
		onAddTurn,
		onRemoveTurn
	}: Props = $props();

	let nameError = $derived(issueMessage(setupIssues, `${issuePath}.name`));
	let identifierError = $derived(issueMessage(setupIssues, `${issuePath}.identifier`));
	let initiativeStatError = $derived(issueMessage(setupIssues, `${issuePath}.initiativeStat`));
	let factionError = $derived(issueMessage(setupIssues, `${issuePath}.factionId`));
	let npcTypeError = $derived(issueMessage(setupIssues, `${issuePath}.creatureTypeId`));

	const hasAppRollTurn = $derived(
		creature.turns.some((turn) => turn.initiative.kind === 'roll' && turn.initiative.mode === 'app')
	);
</script>

<div class={isInFaction ? 'creature-fields creature-in-faction-fields' : 'creature-fields'}>
	<FormGroup class="creature-fields-control" style="--form-group-row-gap:8px;">
		{#if onFactionChange}
			<SelectInput
				label="Faction"
				aria-label={`Faction for ${name}`}
				value={creature.factionId}
				disabled={!isConfigurable}
				isInvalid={factionError !== undefined}
				invalidMessage={factionError}
				onchange={(event) => onFactionChange?.(creature.id, event.currentTarget.value as StableId)}
			>
				<option value={creature.factionId} disabled>Missing faction</option>
				{#each factions as faction (faction.id)}<option value={faction.id}>
						{faction.name}
					</option>{/each}
			</SelectInput>
		{/if}
		{#if creature.kind === 'character'}
			<TextInput
				label="Character name"
				aria-label={`Character name: ${characterName}`}
				value={characterName}
				disabled={!isConfigurable}
				isInvalid={nameError !== undefined}
				invalidMessage={nameError}
				oninput={(event) => onCharacterNameChange(creature.id, event.currentTarget.value)}
			/>
			{#if hasAppRollTurn}
				<NumberInput
					label="Initiative"
					digits={1}
					aria-label={`Initiative stat for ${characterName}`}
					value={characterInitiativeStat ?? ''}
					disabled={!isConfigurable}
					min="0"
					step="1"
					isInvalid={initiativeStatError !== undefined}
					invalidMessage={initiativeStatError}
					oninput={(event) => {
						const value = event.currentTarget.valueAsNumber;
						onCharacterInitiativeStatChange(
							creature.id,
							Number.isFinite(value) ? value : undefined
						);
					}}
				/>
			{/if}
		{:else if creature.kind === 'npc'}
			<SelectInput
				label="NPC type"
				aria-label={`NPC type for ${name}`}
				value={creature.creatureTypeId}
				disabled={!isConfigurable}
				isInvalid={npcTypeError !== undefined}
				invalidMessage={npcTypeError}
				onchange={(event) => {
					const isAccepted = onNpcTypeChange(creature.id, event.currentTarget.value as StableId);
					if (!isAccepted) event.currentTarget.value = creature.creatureTypeId;
				}}
			>
				{#if !npcTypes.some((npcType) => creature.kind === 'npc' && npcType.id === creature.creatureTypeId)}
					<option value={creature.creatureTypeId} disabled>Missing NPC type</option>
				{/if}
				{#each npcTypes as npcType (npcType.id)}
					<option value={npcType.id}>{npcType.name}</option>
				{/each}
			</SelectInput>
			<TextInput
				label="NPC identifier"
				value={creature.identifier}
				disabled={!isConfigurable}
				isInvalid={identifierError !== undefined}
				invalidMessage={identifierError}
				oninput={(event) => onNpcIdentifierChange(creature.id, event.currentTarget.value)}
			/>
		{/if}
		<CheckboxInput
			label={`${isChallengeRunning ? 'Is hidden' : 'Start hidden'} ${name}`}
			checked={creature.isHidden}
			disabled={!isVisibilityConfigurable}
			onchange={(event) => onVisibilityChange(creature.id, event.currentTarget.checked)}
		/>
	</FormGroup>
</div>
<div class="creature-turn-list">
	<EntityList
		entities={creature.turns}
		addActions={[
			{
				label: 'Add turn',
				icon: 'turn',
				ariaLabel: `Add turn for ${name}`,
				isDisabled: !canManageCreaturesAndTurns,
				onAdd: () => onAddTurn(creature.id)
			}
		]}
		legendSelector={(turn) => `Turn ${creature.turns.indexOf(turn) + 1}`}
		removeAriaLabelSelector={(turn) =>
			`Remove Turn ${creature.turns.indexOf(turn) + 1} for ${name}`}
		itemOptionsSelector={(turn, index) => ({
			headingLevel: 'h5',
			headerSize: 'compact',
			spacing: 'compact',
			removeTitle: 'Remove turn',
			isRemoveDisabled: !canManageCreaturesAndTurns,
			fieldsetAttributes: {
				class: 'turn-card',
				style: 'min-width:0;margin:0;border:0;padding:0;background:transparent;',
				['data-entity-id']: turn.id,
				['aria-label']: `Turn ${index + 1}`
			}
		})}
		onRemove={(turn) => onRemoveTurn(creature.id, turn.id)}
	>
		{#snippet entityEditor(turn, index)}
			<TurnEditor
				{turn}
				{setupIssues}
				issuePath={`${issuePath}.turns[${index}].initiative`}
				targetTurns={targetTurns.filter((target) => target.id !== turn.id)}
				siblingCount={siblingCount(turn.id)}
				isConfigurable={isTurnConfigurable(turn.id)}
				onChange={(change) => onTurnChange(creature.id, turn.id, change)}
			/>
		{/snippet}
	</EntityList>
</div>

<style>
	.creature-turn-list {
		grid-column: 1 / -1;
	}

	.creature-fields {
		--form-group-grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.creature-in-faction-fields {
		--form-group-grid-template-columns: minmax(0, 1fr);
	}

	@media (max-width: 640px) {
		.creature-fields {
			--form-group-grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
