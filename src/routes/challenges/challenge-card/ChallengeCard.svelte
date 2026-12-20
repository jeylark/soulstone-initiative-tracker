<script lang="ts">
	import { ActionControl, ActionControlGroup, ActionControlGroupItem, Card } from '#lib/components';
	import { resolve } from '$app/paths';
	import type { Challenge } from '#lib/challenge';

	interface Props {
		/** Saved challenge summarized by this card. */
		challenge: Challenge;
		/** Whether copying is unavailable while another library action is active. */
		isCopyDisabled: boolean;
		/** Called when the DM asks to copy this challenge's setup settings. */
		onCopy: () => void;
	}

	let { challenge, isCopyDisabled, onCopy }: Props = $props();

	const title = $derived(challenge.name || 'Untitled challenge');
	const isChallengeRunning = $derived(challenge.runState?.generatedTurnOrder !== undefined);
	const characterNames = $derived(
		challenge.creatures.flatMap((creature) =>
			creature.kind === 'character' ? [creature.name] : []
		)
	);
	const npcTypeNames = $derived(challenge.npcTypes.map((npcType) => npcType.name));
	const rosterSummary = $derived(
		`${characterNames.length} ${characterNames.length === 1 ? 'PC' : 'PCs'}, ` +
			`${npcTypeNames.length} NPC ${npcTypeNames.length === 1 ? 'type' : 'types'}`
	);
	const modifiedDate = $derived(challenge.updatedAt.toLocaleDateString());
</script>

<Card
	{title}
	headingLevel="h3"
	headerSize="medium"
	isFullHeight
	isAccented={true}
	isMuted={challenge.isFinished}
	accentColor={challenge.isFinished
		? '#808080'
		: isChallengeRunning
			? 'var(--color-accent)'
			: 'var(--color-warning)'}
>
	<div class="challenge-details">
		<div class="modified-row">
			<time datetime={challenge.updatedAt.toISOString()} aria-label={`Modified ${modifiedDate}`}>
				{modifiedDate}
			</time>
			<ActionControlGroup>
				<ActionControlGroupItem>
					<ActionControl
						href={resolve('/challenges/[challengeId]', { challengeId: challenge.id })}
						aria-label={`Load ${title}`}
					>
						Load
					</ActionControl>
				</ActionControlGroupItem>
				<ActionControlGroupItem>
					<ActionControl aria-label={`Copy ${title}`} disabled={isCopyDisabled} onclick={onCopy}>
						Copy
					</ActionControl>
				</ActionControlGroupItem>
			</ActionControlGroup>
		</div>
		<p class="challenge-status">
			{challenge.isFinished ? 'Finished' : isChallengeRunning ? 'Running' : 'Not running'}
		</p>
		<div class="roster-full">
			{@render roster('full')}
		</div>
		<details class="roster-compact" name="challenge-roster">
			<summary>{rosterSummary}</summary>
			{@render roster('compact')}
		</details>
	</div>
</Card>

{#snippet roster(variant: string)}
	<dl>
		<div class="challenge-row">
			<dt id={`${challenge.id}-${variant}-characters`}>PCs</dt>
			<dd>
				{#if characterNames.length === 0}
					None
				{:else}
					<ul aria-labelledby={`${challenge.id}-${variant}-characters`}>
						{#each characterNames as name, index (index)}
							<li>{name}</li>
						{/each}
					</ul>
				{/if}
			</dd>
		</div>
		<div class="challenge-row">
			<dt id={`${challenge.id}-${variant}-npc-types`}>NPCs</dt>
			<dd>
				{#if npcTypeNames.length === 0}
					None
				{:else}
					<ul aria-labelledby={`${challenge.id}-${variant}-npc-types`}>
						{#each npcTypeNames as name, index (index)}
							<li>{name}</li>
						{/each}
					</ul>
				{/if}
			</dd>
		</div>
	</dl>
{/snippet}

<style>
	.challenge-details {
		display: grid;
		gap: 12px;
	}

	.modified-row {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
	}

	.challenge-status {
		margin: 0;
		font-weight: 600;
	}

	dl {
		display: grid;
		gap: 8px;
		margin: 0;
	}

	.challenge-row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 8px;
	}

	dt {
		font-weight: 600;
	}

	dd {
		margin: 0 0 8px;
		overflow-wrap: anywhere;
	}

	summary {
		cursor: pointer;
		font-weight: 600;
	}

	details dl {
		margin-top: 8px;
	}

	.roster-compact {
		display: none;
	}

	@media (max-width: 759px) {
		.roster-full {
			display: none;
		}

		.roster-compact {
			display: block;
		}
	}

	@media (min-width: 760px) {
		.roster-compact {
			display: none;
		}
	}

	ul {
		margin: 0;
		padding-inline-start: 24px;
	}
</style>
