<script lang="ts">
	import type { DeepReadonly } from '#lib/common';
	import {
		ActionControl,
		ActionControlGroup,
		ActionControlGroupItem,
		ErrorDisplay,
		SelectInput,
		ViewPage
	} from '#lib/components';
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ChallengeCard from './challenge-card';
	import NewChallengeCard from './new-challenge-card';
	import {
		ChallengeLibraryStorageError,
		ChallengeLibraryValidationError,
		CHALLENGE_FORMAT_VERSION,
		DEFAULT_FAIRNESS_WEIGHT,
		loadChallengeLibraryWithDiagnostics,
		saveChallengesToLibrary,
		saveChallengeToLibrary,
		type Challenge,
		type ChallengeLibrary
	} from '#lib/data';
	import {
		ChallengeJsonFileError,
		backupChallengeLibraryToJsonFile,
		copyChallengeSettings,
		getNextFactionColor,
		loadChallengeLibraryWithMigration,
		prepareChallengeImport,
		readChallengeLibraryJsonFile
	} from '#lib/challenge';
	import { createUuid } from '#lib/common';

	type LoadStatus = 'loading' | 'ready' | 'error';

	let loadStatus = $state<LoadStatus>('loading');
	let challenges = $state<readonly Challenge[]>([]);
	let loadErrorDetails = $state('');
	let unreadableDetails = $state('');
	let createErrorDetails = $state('');
	let copyErrorDetails = $state('');
	let downloadErrorDetails = $state('');
	let isCreating = $state(false);
	let isCopying = $state(false);
	let isDownloading = $state(false);
	let isUploading = $state(false);
	let uploadErrorDetails = $state('');
	let statusMessage = $state('');
	let fileInput: HTMLInputElement;
	let importHeading = $state<HTMLHeadingElement>();
	let pendingLibrary = $state<ChallengeLibrary>();
	let conflicts = $state<readonly Readonly<{ id: string; name: string; canReplace: boolean }>[]>(
		[]
	);
	let resolutions = $state<Record<string, string>>({});
	let hasUnresolvedConflicts = $derived(conflicts.some(({ id }) => !resolutions[id]));
	let draftChallenge: Challenge | undefined;

	function describeError(error: unknown): string {
		if (
			error instanceof ChallengeLibraryValidationError ||
			error instanceof ChallengeJsonFileError
		) {
			return [
				`${error.name}: ${error.message}`,
				...error.issues.map((issue) => `${issue.path}: ${issue.message}`)
			].join('\n');
		}
		if (error instanceof ChallengeLibraryStorageError) {
			return [`${error.name}: ${error.message}`, error.cause ? error.cause.message : '']
				.filter(Boolean)
				.join('\n');
		}
		if (error instanceof Error) return `${error.name}: ${error.message}`;
		return 'An unexpected error occurred.';
	}

	async function loadChallenges(): Promise<void> {
		loadStatus = 'loading';
		loadErrorDetails = '';
		unreadableDetails = '';
		try {
			const result = await loadChallengeLibraryWithMigration(async () =>
				window.confirm(
					'Your saved challenge library needs an update. Download a backup of the original before updating? Choose Cancel to update without a backup.'
				)
			);
			challenges = result.library.challenges;
			unreadableDetails = result.unreadableChallenges
				.map((entry) =>
					[
						`${entry.name?.trim() || `Challenge ${entry.index + 1}`}${entry.id ? ` (${entry.id})` : ''}`,
						...entry.issues.map((issue) => `${issue.path}: ${issue.message}`)
					].join('\n')
				)
				.join('\n\n');
			loadStatus = 'ready';
		} catch (error) {
			loadErrorDetails = describeError(error);
			loadStatus = 'error';
		}
	}

	function createDraftChallenge(): Challenge {
		const createdAt = new Date();
		const playersColor = getNextFactionColor([]);
		const enemiesColor = getNextFactionColor([{ color: playersColor }]);
		return {
			id: createUuid(),
			name: '',
			createdAt,
			updatedAt: createdAt,
			factions: [
				{ id: createUuid(), name: 'Players', color: playersColor },
				{ id: createUuid(), name: 'Enemies', color: enemiesColor }
			],
			npcTypes: [],
			fairnessWeight: DEFAULT_FAIRNESS_WEIGHT,
			isFinished: false,
			creatures: []
		};
	}

	async function createChallenge(): Promise<void> {
		if (isCreating || isCopying) return;
		isCreating = true;
		createErrorDetails = '';
		draftChallenge ??= createDraftChallenge();
		try {
			await saveChallengeToLibrary($state.snapshot(draftChallenge));
			await goto(resolve('/challenges/[challengeId]', { challengeId: draftChallenge.id }), {
				// eslint-disable-next-line @typescript-eslint/naming-convention -- SvelteKit fixes this option name
				replace: true
			});
		} catch (error) {
			createErrorDetails = describeError(error);
		} finally {
			isCreating = false;
		}
	}

	async function copyChallenge(challenge: DeepReadonly<Challenge>): Promise<void> {
		if (isCopying || isCreating || isUploading || pendingLibrary) return;
		isCopying = true;
		copyErrorDetails = '';
		try {
			const copiedChallenge = copyChallengeSettings($state.snapshot(challenge), {
				formatVersion: CHALLENGE_FORMAT_VERSION,
				challenges: $state.snapshot(challenges)
			});
			await saveChallengeToLibrary(copiedChallenge);
			challenges = [...challenges, copiedChallenge];
			await goto(resolve('/challenges/[challengeId]', { challengeId: copiedChallenge.id }), {
				// eslint-disable-next-line @typescript-eslint/naming-convention -- SvelteKit fixes this option name
				replace: true
			});
		} catch (error) {
			copyErrorDetails = describeError(error);
		} finally {
			isCopying = false;
		}
	}

	async function downloadLibrary(): Promise<void> {
		if (isDownloading) return;
		isDownloading = true;
		downloadErrorDetails = '';
		statusMessage = '';
		try {
			await backupChallengeLibraryToJsonFile();
			statusMessage = 'Library downloaded.';
		} catch (error) {
			downloadErrorDetails = describeError(error);
		} finally {
			isDownloading = false;
		}
		await restoreFocus('download-library');
	}

	async function uploadLibrary(): Promise<void> {
		const file = fileInput.files?.[0];
		fileInput.value = '';
		if (!file || isUploading || isCopying) return;
		isUploading = true;
		uploadErrorDetails = '';
		statusMessage = '';
		try {
			const imported = await readChallengeLibraryJsonFile(file, async () =>
				window.confirm('This file uses an older challenge format. Update it before importing?')
			);
			const current = await loadChallengeLibraryWithDiagnostics();
			conflicts = imported.challenges.flatMap((challenge) => {
				const id = challenge.id.toLowerCase();
				const hasReadable = current.library.challenges.some(
					(saved) => saved.id.toLowerCase() === id
				);
				const hasUnreadable = current.unreadableChallenges.some(
					(saved) => saved.id?.toLowerCase() === id
				);
				return hasReadable || hasUnreadable
					? [
							{
								id: challenge.id,
								name: challenge.name.trim() || 'Unnamed challenge',
								canReplace: hasReadable
							}
						]
					: [];
			});
			resolutions = {};
			pendingLibrary = imported;
		} catch (error) {
			if (error instanceof ChallengeJsonFileError && error.code === 'migration-declined') {
				statusMessage = 'Import canceled; the older file was not migrated.';
			} else {
				uploadErrorDetails = describeError(error);
			}
		} finally {
			isUploading = false;
		}
		if (!pendingLibrary) await restoreFocus('upload-library');
	}

	async function importChallenges(): Promise<void> {
		if (!pendingLibrary || isUploading || isCopying || hasUnresolvedConflicts) return;
		isUploading = true;
		uploadErrorDetails = '';
		try {
			let library = (await loadChallengeLibraryWithDiagnostics()).library;
			const importedChallenges: Challenge[] = [];
			for (const challenge of $state.snapshot(pendingLibrary).challenges) {
				const resolution = resolutions[challenge.id];
				if (resolution === 'skip') continue;
				const prepared = prepareChallengeImport(
					library,
					{
						content: { formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [challenge] },
						isPartial: false,
						unreadableFields: []
					},
					resolution === 'replace'
						? { resolution: 'replace', activeChallengeIds: new Set() }
						: resolution === 'copy'
							? { resolution: 'copy' }
							: undefined
				);
				library = prepared.library;
				importedChallenges.push(prepared.challenge);
			}
			if (importedChallenges.length > 0) await saveChallengesToLibrary(importedChallenges);
			statusMessage = `${importedChallenges.length} challenges imported.`;
			pendingLibrary = undefined;
			await loadChallenges();
		} catch (error) {
			uploadErrorDetails = describeError(error);
		} finally {
			isUploading = false;
			if (!pendingLibrary) await focusUploadButton();
		}
	}

	async function focusUploadButton(): Promise<void> {
		await tick();
		document.getElementById('upload-library')?.focus();
	}

	/** Moves focus back to a button that was disabled while its action ran, unless focus moved elsewhere. */
	async function restoreFocus(id: string): Promise<void> {
		await tick();
		const active = document.activeElement;
		if (!active || active === document.body || active.id === id)
			document.getElementById(id)?.focus();
	}

	async function cancelImport(): Promise<void> {
		pendingLibrary = undefined;
		uploadErrorDetails = '';
		await focusUploadButton();
	}

	$effect(() => {
		if (pendingLibrary) importHeading?.focus();
	});

	onMount(() => {
		void loadChallenges();
	});
</script>

{#snippet newChallengeCard()}
	<div role="listitem">
		<NewChallengeCard
			isDisabled={isCreating || isCopying || isUploading || !!pendingLibrary}
			{isCreating}
			onCreate={() => void createChallenge()}
		/>
	</div>
{/snippet}

<ViewPage title="Challenges">
	{#if loadStatus === 'ready' && unreadableDetails}
		<ErrorDisplay
			message="Some saved challenges could not be loaded."
			details={unreadableDetails}
		/>
	{/if}
	{#if loadStatus === 'loading'}
		<p>Loading saved challenges…</p>
	{:else if loadStatus === 'error'}
		{#if createErrorDetails}
			<ErrorDisplay message="The new challenge could not be saved." details={createErrorDetails} />
			<ActionControl variant="neutral" onclick={() => void createChallenge()}>
				Try again
			</ActionControl>
		{:else}
			<ErrorDisplay
				message="The saved challenges could not be loaded."
				details={loadErrorDetails}
			/>
			<ActionControl variant="neutral" onclick={() => void loadChallenges()}>
				Try again
			</ActionControl>
		{/if}
		<div class="new-challenge-row">
			{@render newChallengeCard()}
		</div>
	{:else}
		<h2>Saved challenges</h2>
		<div class="new-challenge-row">
			{@render newChallengeCard()}
		</div>
		<div class="challenge-cards" role="list" aria-label="Saved challenges">
			{#each challenges as challenge (challenge.id)}
				<div role="listitem">
					<ChallengeCard
						{challenge}
						isCopyDisabled={isCreating || isCopying || isUploading || !!pendingLibrary}
						onCopy={() => void copyChallenge(challenge)}
					/>
				</div>
			{/each}
		</div>
	{/if}
	{#if createErrorDetails && loadStatus !== 'error'}
		<ErrorDisplay message="The new challenge could not be saved." details={createErrorDetails} />
		<ActionControl variant="neutral" onclick={() => void createChallenge()}>
			Try again
		</ActionControl>
	{/if}
	{#if copyErrorDetails}
		<ErrorDisplay message="The challenge could not be copied." details={copyErrorDetails} />
	{/if}
	{#if downloadErrorDetails}
		<ErrorDisplay
			message="The challenge library could not be downloaded."
			details={downloadErrorDetails}
		/>
	{/if}
	<ActionControl
		id="download-library"
		disabled={isDownloading}
		onclick={() => void downloadLibrary()}
	>
		{isDownloading ? 'Downloading…' : 'Download Library'}
	</ActionControl>
	<input
		bind:this={fileInput}
		type="file"
		accept=".json,.gz,application/json,application/gzip"
		aria-label="Library JSON file"
		hidden
		onchange={() => void uploadLibrary()}
	/>
	<ActionControl
		id="upload-library"
		disabled={isCreating || isCopying || isUploading || !!pendingLibrary}
		onclick={() => fileInput.click()}
	>
		{isUploading ? 'Uploading…' : 'Upload Library'}
	</ActionControl>
	{#if uploadErrorDetails}
		<ErrorDisplay
			message="The challenge library could not be uploaded."
			details={uploadErrorDetails}
		/>
	{/if}
	{#if pendingLibrary}
		<section aria-labelledby="import-heading">
			<h2 id="import-heading" tabindex="-1" bind:this={importHeading}>Import library</h2>
			<p>
				The file contains {pendingLibrary.challenges.length} challenges. Existing challenges are kept
				unless you choose Replace.
			</p>
			{#each conflicts as conflict, index (conflict.id)}
				<div class="import-conflict">
					<div id={`import-conflict-${index}`}>
						<p>A saved challenge already uses this ID: {conflict.id}.</p>
						{#if !conflict.canReplace}
							<p>The saved record is unreadable and cannot be replaced by a merge.</p>
						{/if}
					</div>
					<SelectInput
						label={conflict.name}
						aria-describedby={`import-conflict-${index}`}
						value={resolutions[conflict.id] ?? ''}
						onchange={(event) => {
							resolutions[conflict.id] = event.currentTarget.value;
						}}
						disabled={isUploading}
					>
						<option value="">Choose an action</option>
						{#if conflict.canReplace}<option value="replace">
								Replace existing challenge
							</option>{/if}
						<option value="copy">Import a copy</option>
						<option value="skip">Skip</option>
					</SelectInput>
				</div>
			{/each}
			<ActionControlGroup>
				<ActionControlGroupItem>
					<ActionControl
						disabled={isUploading || hasUnresolvedConflicts}
						onclick={() => void importChallenges()}
					>
						Import challenges
					</ActionControl>
				</ActionControlGroupItem>
				<ActionControlGroupItem>
					<ActionControl
						variant="neutral"
						disabled={isUploading}
						onclick={() => void cancelImport()}
					>
						Cancel import
					</ActionControl>
				</ActionControlGroupItem>
			</ActionControlGroup>
		</section>
	{/if}
	{#if statusMessage}<p role="status">{statusMessage}</p>{/if}
</ViewPage>

<style>
	h2 {
		margin: 24px 0 12px;
		font-size: 18px;
		font-weight: 600;
	}

	.import-conflict {
		margin-block: 16px;
		overflow-wrap: anywhere;
	}

	.new-challenge-row {
		display: grid;
		grid-template-columns: minmax(min(100%, 300px), 360px);
		margin: 0 0 12px;
	}

	.challenge-cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 360px));
		gap: 12px;
		margin: 0 0 24px;
	}
</style>
