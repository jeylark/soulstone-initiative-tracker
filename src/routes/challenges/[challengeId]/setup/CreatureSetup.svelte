<script lang="ts">
	import type {
		ChallengeCreature,
		Faction,
		FactionColor,
		NpcType,
		StableId,
		ValidationIssue
	} from '#lib/challenge';
	import type { TurnEditorChange } from './challenge-setup-types';
	import FactionEditor from './FactionEditor.svelte';
	import { Section, EntityList } from '#lib/components';
	import { countInlineIssues } from './issue-messages';

	interface Props {
		factions: readonly Faction[];
		creatures: readonly ChallengeCreature[];
		npcTypes: readonly NpcType[];
		setupIssues: readonly ValidationIssue[];
		npcTypeId: StableId | '';
		canManageFactions: boolean;
		canManageCreaturesAndTurns: boolean;
		isCreatureConfigurable: (creatureId: StableId) => boolean;
		isChallengeRunning: boolean;
		isCreatureVisibilityConfigurable: (creatureId: StableId) => boolean;
		isTurnConfigurable: (turnId: StableId) => boolean;
		onCreateFaction: () => void;
		onRenameFaction: (factionId: StableId, name: string) => void;
		onFactionColorChange: (factionId: StableId, color: FactionColor) => void;
		onRemoveFaction: (factionId: StableId) => void;
		onCreateCharacter: (factionId: StableId) => void;
		onCreateNpc: (factionId: StableId) => void;
		onCreatureVisibilityChange: (creatureId: StableId, isHidden: boolean) => void;
		onCreatureFactionChange?: (creatureId: StableId, factionId: StableId) => void;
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
		onRemoveCreature: (creatureId: StableId) => void;
	}

	let {
		factions,
		creatures,
		npcTypes,
		setupIssues,
		npcTypeId,
		canManageFactions,
		canManageCreaturesAndTurns,
		isCreatureConfigurable,
		isChallengeRunning,
		isCreatureVisibilityConfigurable,
		isTurnConfigurable,
		onCreateFaction,
		onRenameFaction,
		onFactionColorChange,
		onRemoveFaction,
		onCreateCharacter,
		onCreateNpc,
		onCreatureVisibilityChange,
		onCreatureFactionChange,
		onNpcTypeChange,
		onCharacterNameChange,
		onCharacterInitiativeStatChange,
		onNpcIdentifierChange,
		onTurnChange,
		onAddTurn,
		onRemoveTurn,
		onRemoveCreature
	}: Props = $props();
</script>

<Section
	title="Factions"
	persistenceKey="setup-factions"
	validationCount={countInlineIssues(setupIssues, ['$.factions', '$.creatures'])}
>
	<fieldset class="setup-section faction-board-section">
		<legend class="visually-hidden" data-visually-hidden>Factions</legend>
		{#snippet unassignedFactionItem()}
			{#if creatures.some((creature) => !factions.some((faction) => faction.id === creature.factionId))}
				<FactionEditor
					{factions}
					{creatures}
					{npcTypes}
					{setupIssues}
					{npcTypeId}
					{canManageFactions}
					{canManageCreaturesAndTurns}
					{isCreatureConfigurable}
					{isChallengeRunning}
					{isCreatureVisibilityConfigurable}
					{isTurnConfigurable}
					factionIndex={-1}
					onRename={onRenameFaction}
					onColorChange={onFactionColorChange}
					{onCreateCharacter}
					{onCreateNpc}
					{onCreatureVisibilityChange}
					{onCreatureFactionChange}
					{onNpcTypeChange}
					{onCharacterNameChange}
					{onCharacterInitiativeStatChange}
					{onNpcIdentifierChange}
					{onTurnChange}
					{onAddTurn}
					{onRemoveTurn}
					{onRemoveCreature}
				/>
			{/if}
		{/snippet}
		<EntityList
			entities={factions}
			afterEntityItems={[unassignedFactionItem]}
			addActions={[
				{
					label: 'Add Faction',
					icon: 'faction',
					isDisabled: !canManageFactions,
					onAdd: onCreateFaction
				}
			]}
			layout="grid"
			legendSelector={(faction) => faction.name}
			removeAriaLabelSelector={(faction) => `Remove faction ${faction.name}`}
			itemOptionsSelector={(faction, factionIndex) => ({
				headingLevel: 'h3',
				headerSize: 'medium',
				spacing: 'compact',
				isCollapsible: true,
				validationCount: countInlineIssues(setupIssues, [
					`$.factions[${factionIndex}]`,
					...creatures.flatMap((creature, creatureIndex) =>
						creature.factionId === faction.id ? [`$.creatures[${creatureIndex}]`] : []
					)
				]),
				removeTitle: 'Remove faction',
				isRemoveDisabled: !canManageFactions,
				fieldsetAttributes: {
					class: 'faction-panel',
					style:
						'display:flex;min-width:0;min-inline-size:0;flex-direction:column;gap:14px;margin:0;border:0;padding:0;background:transparent;',
					['data-entity-id']: faction.id
				}
			})}
			onRemove={(faction) => onRemoveFaction(faction.id)}
		>
			{#snippet entityEditor(faction, factionIndex)}
				<FactionEditor
					{faction}
					{factionIndex}
					{creatures}
					{npcTypes}
					{setupIssues}
					{npcTypeId}
					{canManageFactions}
					{canManageCreaturesAndTurns}
					{isCreatureConfigurable}
					{isChallengeRunning}
					{isCreatureVisibilityConfigurable}
					{isTurnConfigurable}
					onRename={onRenameFaction}
					onColorChange={onFactionColorChange}
					{onCreateCharacter}
					{onCreateNpc}
					{onCreatureVisibilityChange}
					{onNpcTypeChange}
					{onCharacterNameChange}
					{onCharacterInitiativeStatChange}
					{onNpcIdentifierChange}
					{onTurnChange}
					{onAddTurn}
					{onRemoveTurn}
					{onRemoveCreature}
				/>
			{/snippet}
		</EntityList>
	</fieldset>
</Section>
