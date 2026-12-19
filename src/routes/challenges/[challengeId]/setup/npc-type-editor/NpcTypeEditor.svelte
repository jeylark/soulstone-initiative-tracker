<script lang="ts">
	import type { NpcType, StableId, ValidationIssue } from '#lib/challenge';
	import { Section, EntityList, FormGroup, NumberInput, TextInput } from '#lib/components';
	import { countInlineIssues, issueMessage } from '#routes/challenges';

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
				{@const nameError = issueMessage(setupIssues, `$.npcTypes[${index}].name`)}
				{@const statError = issueMessage(setupIssues, `$.npcTypes[${index}].initiativeStat`)}
				<div class="npc-type-fields">
					<FormGroup class="npc-type-fields-control" style="--form-group-row-gap:8px;">
						<TextInput
							label="NPC type name"
							aria-label={`NPC type name: ${npcType.name}`}
							value={npcType.name}
							disabled={!isNpcTypeConfigurable(npcType.id)}
							isInvalid={nameError !== undefined}
							invalidMessage={nameError}
							oninput={(event) => onRename(npcType.id, event.currentTarget.value)}
						/>
						<NumberInput
							label="Initiative"
							digits={1}
							aria-label={`Initiative stat for ${npcType.name}`}
							value={npcType.initiativeStat}
							disabled={!isNpcTypeConfigurable(npcType.id)}
							min="0"
							step="1"
							isInvalid={statError !== undefined}
							invalidMessage={statError}
							oninput={(event) => {
								const value = event.currentTarget.valueAsNumber;
								if (Number.isFinite(value)) onInitiativeStatChange(npcType.id, value);
							}}
						/>
					</FormGroup>
				</div>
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

	.npc-type-fields {
		--form-group-grid-template-columns: minmax(0, 1fr) minmax(72px, 0.5fr);
	}

	@media (max-width: 640px) {
		.npc-type-fields {
			--form-group-grid-template-columns: minmax(0, 1fr) 82px;
		}
	}
</style>
