<script lang="ts">
	import type { NpcType, StableId, ValidationIssue } from '#lib/data';
	import { Section, EntityList } from '#lib/components';
	import { countInlineIssues } from '#routes/challenges';
	import NpcTypeEditorItem from './NpcTypeEditorItem.svelte';

	interface Props {
		npcTypes: readonly NpcType[];
		setupIssues: readonly ValidationIssue[];
		canManageNpcTypes: boolean;
		isNpcTypeConfigurable: (npcTypeId: StableId) => boolean;
		onCreate: () => void;
		onRename: (npcTypeId: StableId, name: string) => void;
		onInitiativeStatChange: (npcTypeId: StableId, initiativeStat: number) => void;
		onRemove: (npcTypeId: StableId) => void;
	}

	let {
		npcTypes,
		setupIssues,
		canManageNpcTypes,
		isNpcTypeConfigurable,
		onCreate,
		onRename,
		onInitiativeStatChange,
		onRemove
	}: Props = $props();
</script>

<Section
	title="NPC types"
	persistenceKey="setup-npc-types"
	validationCount={countInlineIssues(setupIssues, ['$.npcTypes'])}
>
	<fieldset class="setup-section npc-type-strip-section">
		<legend class="visually-hidden" data-visually-hidden>NPC types</legend>
		<EntityList
			entities={npcTypes}
			addActions={[
				{ label: 'Add NPC Type', icon: 'npcType', isDisabled: !canManageNpcTypes, onAdd: onCreate }
			]}
			layout="strip"
			legendSelector={(npcType) => npcType.name}
			removeAriaLabelSelector={(npcType) => `Remove NPC type ${npcType.name}`}
			itemOptionsSelector={(npcType) => ({
				headingLevel: 'h3',
				headerSize: 'small',
				spacing: 'compact',
				removeTitle: 'Remove NPC type',
				isRemoveDisabled: !canManageNpcTypes,
				fieldsetAttributes: {
					class: 'npc-type-card',
					style: 'min-width:0;margin:0;border:0;padding:0;background:transparent;',
					['data-entity-id']: npcType.id
				}
			})}
			onRemove={(npcType) => onRemove(npcType.id)}
		>
			{#snippet entityEditor(npcType, index)}
				<NpcTypeEditorItem
					{npcType}
					{index}
					{setupIssues}
					isConfigurable={isNpcTypeConfigurable(npcType.id)}
					{onRename}
					{onInitiativeStatChange}
				/>
			{/snippet}
		</EntityList>
	</fieldset>
</Section>

<style>
	.npc-type-strip-section {
		border: 0;
		padding: 0;
		background: transparent;
	}
</style>
