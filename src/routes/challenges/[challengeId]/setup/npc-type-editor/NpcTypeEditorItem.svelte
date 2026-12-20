<script lang="ts">
	import type { NpcType, StableId, ValidationIssue } from '#lib/data';
	import { FormGroup, NumberInput, TextInput } from '#lib/components';
	import { issueMessage } from '#routes/challenges';

	interface Props {
		npcType: NpcType;
		index: number;
		setupIssues: readonly ValidationIssue[];
		isConfigurable: boolean;
		onRename: (npcTypeId: StableId, name: string) => void;
		onInitiativeStatChange: (npcTypeId: StableId, initiativeStat: number) => void;
	}

	let { npcType, index, setupIssues, isConfigurable, onRename, onInitiativeStatChange }: Props =
		$props();

	let nameError = $derived(issueMessage(setupIssues, `$.npcTypes[${index}].name`));
	let statError = $derived(issueMessage(setupIssues, `$.npcTypes[${index}].initiativeStat`));
</script>

<div class="npc-type-fields">
	<FormGroup class="npc-type-fields-control" style="--form-group-row-gap:8px;">
		<TextInput
			label="NPC type name"
			aria-label={`NPC type name: ${npcType.name}`}
			value={npcType.name}
			disabled={!isConfigurable}
			isInvalid={nameError !== undefined}
			invalidMessage={nameError}
			oninput={(event) => onRename(npcType.id, event.currentTarget.value)}
		/>
		<NumberInput
			label="Initiative"
			digits={1}
			aria-label={`Initiative stat for ${npcType.name}`}
			value={npcType.initiativeStat}
			disabled={!isConfigurable}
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

<style>
	.npc-type-fields {
		--form-group-grid-template-columns: minmax(0, 1fr) minmax(72px, 0.5fr);
	}

	@media (max-width: 640px) {
		.npc-type-fields {
			--form-group-grid-template-columns: minmax(0, 1fr) 82px;
		}
	}
</style>
