<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getContext, onMount, type Snippet } from 'svelte';
	import { loadLiveSessionCredential, updateLiveSession, type DeepReadonly } from '#lib';
	import {
		CHALLENGE_FORMAT_VERSION,
		loadChallengeLibraryWithMigration,
		prepareSpawnEditRunState,
		saveChallengeToLibrary,
		getChallengeSetupIssues,
		saveChallengeToJsonFile,
		type Challenge,
		type StableId
	} from '#lib/challenge';
	import { collapseLabels, UiButton, ErrorDisplay, ViewPage } from '#lib/components';
	import RollPanel from './RollPanel.svelte';
	import RunPanel from './RunPanel.svelte';
	import SetupPanel from './SetupPanel.svelte';

	type LoadStatus = 'loading' | 'ready' | 'not-found' | 'error';
	type WorkflowTab = 'setup' | 'roll' | 'run';
	const workflowTabs: readonly WorkflowTab[] = ['setup', 'roll', 'run'];
	const tabLabels: Readonly<Record<WorkflowTab, string>> = {
		setup: 'Setup',
		roll: 'Roll',
		run: 'Run'
	};
	let loadStatus = $state<LoadStatus>('loading');
	let loadErrorDetails = $state('');
	let challenge = $state<Challenge>();
	let activeTab = $state<WorkflowTab>('setup');
	let hasSaveError = $state(false);
	let downloadErrorDetails = $state('');
	let isTransitioning = $state(false);
	let setupIssues = $derived(challenge ? getChallengeSetupIssues(challenge) : []);
	let invalidInitiativeTurnIds = $state<readonly StableId[]>([]);
	let missingInitiativeTurnIds = $state<readonly StableId[]>([]);
	let rollValidationCount = $derived.by(() => {
		const missingIds = new Set(missingInitiativeTurnIds);
		const currentMissingIds =
			challenge?.creatures.flatMap((creature) =>
				creature.turns
					.filter(
						(turn) =>
							turn.initiative.kind === 'roll' &&
							missingIds.has(turn.id) &&
							challenge?.runState?.initiativeResults[turn.id] === undefined
					)
					.map((turn) => turn.id)
			) ?? [];
		return new Set([...invalidInitiativeTurnIds, ...currentMissingIds]).size;
	});
	let runValidationCount = $state(0);
	let saveQueue: Promise<void> = Promise.resolve();
	let saveTimeout: ReturnType<typeof setTimeout> | undefined;
	let isFirstRun = true;
	let isLiveUpdatePending = false;
	const header = getContext<
		{ setContent: (content: Snippet) => void; clearContent: (content: Snippet) => void } | undefined
	>('app-header-content');

	$effect(() => {
		if (loadStatus !== 'ready' || !challenge || !header) return;
		header.setContent(workflowTabContent);
		return () => header.clearContent(workflowTabContent);
	});

	async function loadChallenge(): Promise<void> {
		loadStatus = 'loading';
		try {
			const { library, unreadableChallenges } = await loadChallengeLibraryWithMigration(async () =>
				window.confirm(
					'Your saved challenge library needs a format update. Download a backup of the original before updating? Choose Cancel to update without a backup.'
				)
			);
			challenge = library.challenges.find((item) => item.id === page.params.challengeId);
			const unreadable = unreadableChallenges.find((item) => item.id === page.params.challengeId);
			loadErrorDetails =
				unreadable?.issues.map((issue) => `${issue.path}: ${issue.message}`).join('\n') ?? '';
			loadStatus = challenge ? 'ready' : unreadable ? 'error' : 'not-found';
			if (challenge) {
				const requestedTabValue = page.url.searchParams.get('tab');
				const requestedTab = workflowTabs.find((tab) => tab === requestedTabValue);
				const canOpenRequestedTab =
					requestedTab === 'setup' ||
					(requestedTab !== undefined && getChallengeSetupIssues(challenge).length === 0);
				activeTab = canOpenRequestedTab ? requestedTab : 'setup';
				if (requestedTabValue !== null && activeTab === 'setup') {
					await updateTabUrl('setup');
				}
			}
		} catch (error) {
			loadErrorDetails =
				error instanceof Error
					? `${error.name}: ${error.message}`
					: 'An unexpected error occurred.';
			loadStatus = 'error';
		}
	}

	onMount(() => {
		void loadChallenge();
	});

	$effect(() => {
		if (loadStatus !== 'ready' || !challenge) return;

		const snapshotChallenge = $state.snapshot(challenge);
		if (isFirstRun) {
			isFirstRun = false;
			return;
		}
		const timeout = setTimeout(() => {
			if (saveTimeout === timeout) saveTimeout = undefined;
			const isPublishing = isLiveUpdatePending;
			isLiveUpdatePending = false;
			void enqueueSave(snapshotChallenge)
				.then(() => (isPublishing ? publishLiveSessionUpdate(snapshotChallenge) : undefined))
				.catch(() => undefined);
		}, 300);
		saveTimeout = timeout;
		return () => {
			clearTimeout(timeout);
			if (saveTimeout === timeout) saveTimeout = undefined;
		};
	});

	// Keeps the saved turn order in step with the challenge while a running challenge is edited.
	// This lives here because Setup, Roll, and Run are mounted one at a time.
	$effect(() => {
		if (loadStatus !== 'ready' || !challenge || isTransitioning) return;
		const preparation = prepareSpawnEditRunState($state.snapshot(challenge));
		if (preparation.status === 'not-editing') return;
		missingInitiativeTurnIds =
			preparation.status === 'blocked' && preparation.issue?.status === 'missing-results'
				? preparation.issue.turnIds
				: [];
		if (preparation.status === 'ready' && preparation.isChanged) {
			isLiveUpdatePending = true;
			challenge.runState = preparation.runState;
		}
	});

	async function publishLiveSessionUpdate(
		snapshotChallenge: DeepReadonly<Challenge>
	): Promise<void> {
		try {
			const credential = await loadLiveSessionCredential(snapshotChallenge.id);
			if (credential) await updateLiveSession(credential, snapshotChallenge);
		} catch {
			// Opening the Run tab resumes the session with the saved challenge, which resynchronizes it.
		}
	}

	function enqueueSave(snapshotChallenge: DeepReadonly<Challenge>): Promise<void> {
		const toSave = { ...snapshotChallenge, updatedAt: new Date() };
		const pendingSave = saveQueue.then(() => saveChallengeToLibrary(toSave));
		saveQueue = pendingSave.then(
			() => {
				hasSaveError = false;
			},
			() => {
				hasSaveError = true;
			}
		);
		return pendingSave;
	}

	async function saveNow(): Promise<void> {
		if (!challenge) return;
		if (saveTimeout !== undefined) {
			clearTimeout(saveTimeout);
			saveTimeout = undefined;
		}
		try {
			await enqueueSave($state.snapshot(challenge));
			hasSaveError = false;
		} catch {
			hasSaveError = true;
			throw new Error('Challenge changes could not be saved.');
		}
	}

	async function downloadChallenge(): Promise<void> {
		if (!challenge) return;
		downloadErrorDetails = '';
		try {
			const library = {
				formatVersion: CHALLENGE_FORMAT_VERSION,
				challenges: [$state.snapshot(challenge)]
			};
			await saveChallengeToJsonFile(library, challenge.id);
		} catch (error) {
			downloadErrorDetails =
				error instanceof Error
					? `${error.name}: ${error.message}`
					: 'An unexpected error occurred.';
		}
	}

	async function updateTabUrl(tab: WorkflowTab): Promise<void> {
		const challengeId = challenge?.id ?? page.params.challengeId;
		if (!challengeId) return;
		const url = new URL(page.url.toString());
		if (tab === 'setup') url.searchParams.delete('tab');
		else url.searchParams.set('tab', tab);
		await goto(resolve(`challenges/${challengeId}${url.search}`), {
			['replace']: true
		});
	}

	function isTabFocused(): boolean {
		return document.activeElement?.closest('[role="tablist"]') != null;
	}

	/** Returns focus to the selected tab when a navigation moved it to the page body. */
	function restoreTabFocus(): void {
		const active = document.activeElement;
		if (active && active !== document.body) return;
		document.getElementById(`challenge-tab-${activeTab}`)?.focus();
	}

	async function selectTab(tab: WorkflowTab, isFocusRequested = false): Promise<void> {
		if (tab === activeTab || isTransitioning) return;
		if (tab !== 'setup' && setupIssues.length > 0) return;
		try {
			await saveNow();
		} catch {
			// Keep the current panel open when its latest changes could not be saved.
			return;
		}

		const previousTab = activeTab;
		activeTab = tab;
		if (isFocusRequested) document.getElementById(`challenge-tab-${tab}`)?.focus();
		const hasTabFocus = isTabFocused();
		try {
			await updateTabUrl(tab);
		} catch {
			activeTab = previousTab;
		}
		// SvelteKit resets focus to the body after a navigation. Keep keyboard users in the tab list;
		// `reset: false` would also stop resetting the scroll position, which tab changes rely on.
		if (hasTabFocus) restoreTabFocus();
	}

	function handleTabKeydown(
		event: Readonly<{ key: string; preventDefault: () => void }>,
		tab: WorkflowTab
	): void {
		const currentIndex = workflowTabs.indexOf(tab);
		let nextIndex: number | undefined;
		if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % workflowTabs.length;
		else if (event.key === 'ArrowLeft') {
			nextIndex = (currentIndex + workflowTabs.length - 1) % workflowTabs.length;
		} else if (event.key === 'Home') nextIndex = 0;
		else if (event.key === 'End') nextIndex = workflowTabs.length - 1;
		if (nextIndex === undefined) return;

		event.preventDefault();
		const nextTab = workflowTabs[nextIndex];
		if (!nextTab) return;
		void selectTab(nextTab, true);
	}
</script>

{#snippet workflowTabContent()}
	<div
		class="workflow-tabs"
		role="tablist"
		aria-label="Challenge workflow"
		data-labels-collapsed={undefined}
		use:collapseLabels={{ hasSecondStage: true }}
	>
		{#each workflowTabs as tab (tab)}
			{@const validationCount =
				tab === 'setup'
					? setupIssues.length
					: tab === 'roll'
						? rollValidationCount
						: runValidationCount}
			<UiButton
				variant="tab"
				id={`challenge-tab-${tab}`}
				role="tab"
				aria-label={tabLabels[tab]}
				title={tabLabels[tab]}
				aria-selected={activeTab === tab}
				aria-disabled={(tab !== 'setup' && setupIssues.length > 0) ||
					(isTransitioning && tab !== activeTab)}
				aria-describedby={validationCount > 0 ? `challenge-tab-${tab}-validation` : undefined}
				aria-controls={`challenge-panel-${tab}`}
				tabindex={activeTab === tab ? 0 : -1}
				onclick={() => void selectTab(tab)}
				onkeydown={(event) => handleTabKeydown(event, tab)}
			>
				<span class="tab-label" class:tab-label--collapsible={activeTab !== tab}>
					{tabLabels[tab]}
				</span>
				<span class="tab-label-icon" aria-hidden="true">
					<svg viewBox="0 0 20 20" fill="none">
						{#if tab === 'setup'}
							<path
								d="M7.9 3.8L8.4 1.6L11.6 1.6L12.1 3.8L12.9 4.1L14.8 2.9L17.1 5.2L15.9 7.1L16.2 7.9L18.4 8.4L18.4 11.6L16.2 12.1L15.9 12.9L17.1 14.8L14.8 17.1L12.9 15.9L12.1 16.2L11.6 18.4L8.4 18.4L7.9 16.2L7.1 15.9L5.2 17.1L2.9 14.8L4.1 12.9L3.8 12.1L1.6 11.6L1.6 8.4L3.8 7.9L4.1 7.1L2.9 5.2L5.2 2.9L7.1 4.1Z"
							/>
							<circle cx="10" cy="10" r="2.6" />
						{:else if tab === 'roll'}
							<rect x="3" y="3" width="14" height="14" rx="3" />
							<g class="icon-fill">
								<circle cx="7" cy="7" r="1.1" />
								<circle cx="13" cy="7" r="1.1" />
								<circle cx="10" cy="10" r="1.1" />
								<circle cx="7" cy="13" r="1.1" />
								<circle cx="13" cy="13" r="1.1" />
							</g>
						{:else}
							<path d="M8 5h9M8 10h9M8 15h9" />
							<g class="icon-fill">
								<circle cx="3.8" cy="5" r="1.1" />
								<circle cx="3.8" cy="10" r="1.1" />
								<circle cx="3.8" cy="15" r="1.1" />
							</g>
						{/if}
					</svg>
				</span>
				{#if validationCount > 0}
					<span class="validation-count" aria-hidden="true">{validationCount}</span>
					<span id={`challenge-tab-${tab}-validation`} class="tab-validation-description">
						{validationCount} validation {validationCount === 1 ? 'error' : 'errors'}
					</span>
				{/if}
			</UiButton>
		{/each}
	</div>
{/snippet}

{#snippet downloadAction()}
	<UiButton onclick={() => void downloadChallenge()}>Download</UiButton>
{/snippet}

{#if loadStatus === 'loading'}
	<ViewPage title="Loading challenge">
		<p>Loading challenge…</p>
	</ViewPage>
{:else if loadStatus !== 'ready' || !challenge}
	<ViewPage title="Challenge unavailable">
		{#if loadStatus === 'not-found'}
			<ErrorDisplay message="The challenge was not found." />
		{:else}
			<ErrorDisplay message="The challenge could not be loaded." details={loadErrorDetails} />
			<UiButton variant="neutral" onclick={() => void loadChallenge()}>Try again</UiButton>
		{/if}
		<a href={resolve('/challenges')}>Return to challenges</a>
	</ViewPage>
{:else}
	<div class="challenge-workflow">
		{#if downloadErrorDetails}
			<ErrorDisplay
				message="The challenge could not be downloaded."
				details={downloadErrorDetails}
			/>
		{/if}
		{#if !header}
			{@render workflowTabContent()}
		{/if}
		{#if hasSaveError}
			<ErrorDisplay message="Changes could not be saved." />
		{/if}
		<div
			id={`challenge-panel-${activeTab}`}
			role="tabpanel"
			aria-labelledby={`challenge-tab-${activeTab}`}
			tabindex="0"
		>
			{#if activeTab === 'setup'}
				<SetupPanel sharedChallenge={challenge} onSave={saveNow} titleActions={downloadAction} />
			{:else if activeTab === 'roll'}
				<RollPanel
					sharedChallenge={challenge}
					{missingInitiativeTurnIds}
					onInvalidInitiativeChange={(turnIds) => (invalidInitiativeTurnIds = turnIds)}
					titleActions={downloadAction}
				/>
			{:else}
				<RunPanel
					sharedChallenge={challenge}
					onSave={saveNow}
					onTabChange={selectTab}
					onTransitionChange={(value) => (isTransitioning = value)}
					onValidationCountChange={(count) => (runValidationCount = count)}
					onMissingInitiativeChange={(turnIds) => (missingInitiativeTurnIds = turnIds)}
					titleActions={downloadAction}
				/>
			{/if}
		</div>
	</div>
{/if}

<style>
	.challenge-workflow {
		padding-top: 20px;
	}

	.workflow-tabs {
		display: flex;
		width: min(100%, 400px);
		gap: 4px;
		border-bottom: 1px solid var(--color-border-subtle);
	}

	.workflow-tabs[data-labels-collapsed] .tab-label--collapsible {
		display: none;
	}

	.workflow-tabs[data-labels-collapsed='all'] .tab-label {
		display: none;
	}

	.tab-label-icon {
		display: inline-flex;
		flex: none;
	}

	.tab-label-icon svg {
		display: block;
		width: 18px;
		height: 18px;
		stroke: currentColor;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 1.4;
	}

	.tab-label-icon .icon-fill {
		fill: currentColor;
		stroke: none;
	}

	.validation-count {
		display: inline-flex;
		min-width: 20px;
		height: 20px;
		align-items: center;
		justify-content: center;
		border-radius: 10px;
		padding-inline: 5px;
		background: var(--color-danger-surface);
		color: var(--color-danger);
		font-size: 0.75rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.tab-validation-description {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
		border: 0;
	}

	[role='tabpanel'] {
		min-width: 0;
	}
</style>
