<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { onDestroy, onMount, tick, type Snippet } from 'svelte';
	import type { DeepReadonly } from '#lib/common';
	import {
		advanceTurn,
		retreatTurn,
		createTurnOrderDisplay,
		createTurnDisplayLookup,
		prepareSpawnEditRunState,
		prepareTurnOrder,
		pruneTieDecisions,
		type TurnOrderPreparation
	} from '#lib/challenge';
	import {
		loadChallengeLibrary,
		saveChallengeToLibrary,
		type Challenge,
		type ChallengeRunState,
		type StableId
	} from '#lib/data';
	import {
		ActionControl,
		ActionControlGroup,
		ActionControlGroupItem,
		ErrorDisplay,
		TurnOrderList,
		ViewPage
	} from '#lib/components';
	import {
		createLiveSession,
		deleteLiveSessionCredential,
		endLiveSession,
		loadLiveSessionCredential,
		LiveSessionRequestError,
		regenerateViewerCode,
		resumeLiveSession,
		saveLiveSessionCredential,
		updateLiveSession,
		keepDisplayAwake,
		type LiveSessionCredential,
		type LiveSessionDescriptor
	} from '#lib/common';

	type LoadStatus = 'loading' | 'ready' | 'not-found' | 'error';

	interface Props {
		sharedChallenge?: Challenge;
		onSave?: (isFinishing?: boolean) => Promise<void>;
		onTabChange?: (tab: 'setup') => Promise<void> | void;
		/** Optional action displayed beside the page title. */
		titleActions?: Snippet;
		onTransitionChange?: (isTransitioning: boolean) => void;
		/** Reports how many placement turns or tie groups block turn-order generation. */
		onValidationCountChange?: (count: number) => void;
		/** Reports turns missing initiative after each generation attempt. */
		onMissingInitiativeChange?: (turnIds: readonly StableId[]) => void;
	}

	let {
		sharedChallenge,
		onSave,
		onTabChange,
		onTransitionChange,
		onValidationCountChange,
		onMissingInitiativeChange,
		titleActions
	}: Props = $props();
	type GenerationIssue = Exclude<TurnOrderPreparation, { status: 'generated' }>;

	let loadStatus = $state<LoadStatus>('loading');
	let hasSaveError = $state(false);
	let isSaving = $state(false);
	let isLoadingLiveSession = $state(true);
	let isStartingLiveSession = $state(false);
	let isRegeneratingViewerCode = $state(false);
	let isEndingLiveSession = $state(false);
	let isTextFieldFocused = $state(false);
	let savedLiveSessionCredential = $state<LiveSessionCredential>();
	let liveSessionCredential = $state<LiveSessionCredential>();
	let liveSession = $state<LiveSessionDescriptor>();
	let liveSessionErrorDetails = $state('');
	let localChallenge = $state<Challenge>();
	let challenge = $derived(sharedChallenge ?? localChallenge);
	let startIssue = $state<GenerationIssue>();
	let spawnEditPreparation = $derived(
		challenge ? prepareSpawnEditRunState($state.snapshot(challenge)) : undefined
	);
	/** While editing, the live validation of the challenge data; otherwise the last start attempt. */
	let generationIssue = $derived(
		spawnEditPreparation?.status === 'not-editing' || !spawnEditPreparation
			? startIssue
			: spawnEditPreparation.status === 'blocked'
				? spawnEditPreparation.issue
				: undefined
	);
	let generationIssueCount = $derived.by(() => {
		if (!generationIssue || generationIssue.status === 'missing-results') return 0;
		return generationIssue.status === 'unresolved-ties'
			? generationIssue.groups.length
			: generationIssue.turnIds.length;
	});

	$effect(() => onValidationCountChange?.(generationIssueCount));

	onDestroy(() => onValidationCountChange?.(0));

	$effect(() => {
		if (!liveSession) return;
		const stopWakeLock = keepDisplayAwake();
		return stopWakeLock;
	});

	let saveQueue: Promise<void> = Promise.resolve();
	let isEditing = $derived(challenge?.runState?.spawnEdit !== undefined);
	let isSpawnCurrent = $derived(challenge?.runState?.generatedTurnOrder?.[0]?.kind === 'spawn');
	let turnDisplayLookup = $derived.by(() =>
		challenge ? createTurnDisplayLookup(challenge) : new Map()
	);
	let hiddenTurnIds = $derived.by(
		() =>
			new Set(
				[...turnDisplayLookup.entries()]
					.filter(([, display]) => display.isHidden)
					.map(([turnId]) => turnId)
			)
	);
	let clampedTurnIds = $derived.by(() => {
		if (!challenge?.runState?.generatedTurnOrder) return [];
		const preparation = prepareTurnOrder(challenge, challenge.runState.initiativeResults);
		return preparation.status === 'generated' ? preparation.clampedTurnIds : [];
	});
	let generatedOrderDisplay = $derived.by(() => {
		const generatedTurnOrder = challenge?.runState?.generatedTurnOrder;
		return generatedTurnOrder
			? createTurnOrderDisplay(
					generatedTurnOrder,
					turnDisplayLookup,
					challenge?.runState?.initiativeResults
				)
			: undefined;
	});

	onMount(() => {
		if (sharedChallenge) {
			loadStatus = 'ready';
			void restoreLiveSession();
			return;
		}
		void (async () => {
			try {
				const library = await loadChallengeLibrary();
				const loadedChallenge = library.challenges.find(
					(item) => item.id === page.params.challengeId
				);
				if (!loadedChallenge) {
					loadStatus = 'not-found';
					return;
				}
				localChallenge = loadedChallenge;
				loadStatus = 'ready';
				void restoreLiveSession();
			} catch {
				loadStatus = 'error';
			}
		})();
	});

	function publishStickyFooterHeight(node: HTMLDivElement) {
		const nextTurnBar = node.querySelector<HTMLElement>('.next-turn-control');
		if (!nextTurnBar) return;

		const mobileQuery =
			typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 759px)') : undefined;
		const updateHeight = () => {
			const isMobile = mobileQuery?.matches ?? window.innerWidth <= 759;
			const height = isMobile ? nextTurnBar.getBoundingClientRect().height : 0;
			document.documentElement.style.setProperty('--app-sticky-footer-height', `${height}px`);
		};
		const observer =
			typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(updateHeight);
		observer?.observe(nextTurnBar);
		mobileQuery?.addEventListener('change', updateHeight);
		window.addEventListener('resize', updateHeight);
		updateHeight();

		return {
			destroy() {
				observer?.disconnect();
				mobileQuery?.removeEventListener('change', updateHeight);
				window.removeEventListener('resize', updateHeight);
				document.documentElement.style.removeProperty('--app-sticky-footer-height');
			}
		};
	}

	function isTextEntry(target: EventTarget | null): boolean {
		return (
			target instanceof HTMLElement &&
			target.matches('input, textarea, select, [contenteditable="true"]')
		);
	}

	function handleRunFocusIn(event: FocusEvent): void {
		isTextFieldFocused = isTextEntry(event.target);
	}

	function handleRunFocusOut(event: FocusEvent): void {
		isTextFieldFocused = isTextEntry(event.relatedTarget);
	}

	async function restoreLiveSession(): Promise<void> {
		if (!challenge) {
			isLoadingLiveSession = false;
			return;
		}
		try {
			const credential = await loadLiveSessionCredential(challenge.id);
			if (!credential) return;
			savedLiveSessionCredential = credential;
			isLoadingLiveSession = false;
			await resumeSavedLiveSession();
		} catch (error) {
			liveSessionErrorDetails = describeSessionError(error);
		} finally {
			isLoadingLiveSession = false;
		}
	}

	async function resumeSavedLiveSession(): Promise<void> {
		if (!challenge || !savedLiveSessionCredential) return;

		isLoadingLiveSession = true;
		liveSessionErrorDetails = '';
		try {
			liveSession = await resumeLiveSession(savedLiveSessionCredential, $state.snapshot(challenge));
			liveSessionCredential = savedLiveSessionCredential;
		} catch (error) {
			liveSessionErrorDetails = describeSessionError(error);
			if (
				error instanceof LiveSessionRequestError &&
				(error.status === 401 || error.status === 404)
			) {
				try {
					await deleteLiveSessionCredential(challenge.id);
					savedLiveSessionCredential = undefined;
				} catch (storageError) {
					liveSessionErrorDetails += `\n${describeSessionError(storageError)}`;
				}
			}
		} finally {
			isLoadingLiveSession = false;
		}
	}

	function describeSessionError(error: unknown): string {
		return error instanceof Error
			? `${error.name}: ${error.message}`
			: 'An unexpected error occurred.';
	}

	async function publishLiveSessionUpdate(): Promise<void> {
		const credential = liveSessionCredential ?? savedLiveSessionCredential;
		if (!challenge || !credential) return;

		try {
			liveSession = await updateLiveSession(credential, $state.snapshot(challenge));
			liveSessionErrorDetails = '';
		} catch (error) {
			liveSessionErrorDetails = describeSessionError(error);
		}
	}

	async function startLiveSession(): Promise<void> {
		if (
			!challenge ||
			!generatedOrderDisplay ||
			isStartingLiveSession ||
			liveSession ||
			savedLiveSessionCredential
		) {
			return;
		}

		isStartingLiveSession = true;
		liveSessionErrorDetails = '';
		try {
			const created = await createLiveSession($state.snapshot(challenge));
			liveSession = created.session;
			const credential: LiveSessionCredential = {
				challengeId: challenge.id,
				sessionId: created.session.id,
				reconnectToken: created.reconnectToken
			};
			liveSessionCredential = credential;
			try {
				await saveLiveSessionCredential(credential);
				savedLiveSessionCredential = credential;
			} catch (storageError) {
				try {
					await endLiveSession(credential);
					liveSession = undefined;
					liveSessionCredential = undefined;
					liveSessionErrorDetails = `The reconnect credential could not be saved, so the session was ended.\n${describeSessionError(storageError)}`;
				} catch (endError) {
					liveSessionErrorDetails = `The session started, but its reconnect credential could not be saved.\n${describeSessionError(storageError)}\nThe session could not be ended.\n${describeSessionError(endError)}`;
				}
			}
		} catch (error) {
			liveSessionErrorDetails = describeSessionError(error);
		} finally {
			isStartingLiveSession = false;
		}
	}

	async function regenerateLiveSessionViewerCode(): Promise<void> {
		if (!liveSession || !savedLiveSessionCredential || isRegeneratingViewerCode) return;

		isRegeneratingViewerCode = true;
		liveSessionErrorDetails = '';
		try {
			liveSession = await regenerateViewerCode(savedLiveSessionCredential);
		} catch (error) {
			liveSessionErrorDetails = describeSessionError(error);
		} finally {
			isRegeneratingViewerCode = false;
		}
	}

	async function endCurrentLiveSession(): Promise<void> {
		const credential = liveSessionCredential ?? savedLiveSessionCredential;
		if (!credential || isEndingLiveSession) return;
		if (
			!window.confirm(
				'End this live session? Viewers will lose access, and you will need to start a new session to share again.'
			)
		) {
			return;
		}

		isEndingLiveSession = true;
		liveSessionErrorDetails = '';
		try {
			await endLiveSession(credential);
		} catch (error) {
			liveSessionErrorDetails = describeSessionError(error);
			return;
		} finally {
			isEndingLiveSession = false;
		}

		try {
			await deleteLiveSessionCredential(credential.challengeId);
		} catch (error) {
			liveSessionErrorDetails = `The server session ended, but its saved reconnect credential could not be removed.\n${describeSessionError(error)}`;
		}
		liveSession = undefined;
		liveSessionCredential = undefined;
		savedLiveSessionCredential = undefined;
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

	async function saveRunState(
		nextRunState: DeepReadonly<ChallengeRunState>,
		previousRunState: DeepReadonly<ChallengeRunState> | undefined
	): Promise<boolean> {
		if (!challenge || challenge.isFinished) return false;
		const challengeToSave = { ...$state.snapshot(challenge), runState: nextRunState };
		isSaving = true;
		onTransitionChange?.(true);
		try {
			challenge.runState = nextRunState as ChallengeRunState;
			if (sharedChallenge && onSave) await onSave();
			else await enqueueSave(challengeToSave);
			hasSaveError = false;
			await publishLiveSessionUpdate();
			return true;
		} catch {
			challenge.runState = previousRunState as ChallengeRunState | undefined;
			hasSaveError = true;
			return false;
		} finally {
			isSaving = false;
			onTransitionChange?.(false);
		}
	}

	async function finishChallenge(): Promise<void> {
		if (!challenge || challenge.isFinished || isSaving) return;
		if (!window.confirm('End this challenge? It will become read-only.')) return;

		challenge.isFinished = true;
		isSaving = true;
		onTransitionChange?.(true);
		let isEndChallengeFocusRestorationNeeded = false;
		try {
			if (sharedChallenge && onSave) await onSave(true);
			else await enqueueSave($state.snapshot(challenge));
			hasSaveError = false;
			await tick();
			document.getElementById('challenge-finished-status')?.focus();
		} catch {
			challenge.isFinished = false;
			hasSaveError = true;
			isEndChallengeFocusRestorationNeeded = true;
		} finally {
			isSaving = false;
			onTransitionChange?.(false);
			if (isEndChallengeFocusRestorationNeeded) {
				await tick();
				document.getElementById('end-challenge-button')?.focus();
			}
		}
	}

	async function startEditing(): Promise<void> {
		const runState = challenge?.runState;
		if (
			!challenge ||
			challenge.isFinished ||
			isSaving ||
			!runState ||
			!isSpawnCurrent ||
			runState.spawnEdit
		)
			return;

		startIssue = undefined;
		const snapshotRunState = $state.snapshot(runState);
		const nextRunState: ChallengeRunState = {
			...snapshotRunState,
			generatedTurnOrder: [{ kind: 'spawn' }],
			spawnEdit: {
				newCreatureIds: [],
				newNpcTypeIds: [],
				newTurnIds: [],
				lockedInitiativeTurnIds: Object.keys(snapshotRunState.initiativeResults) as StableId[]
			}
		};
		// Editing ends in a regenerated order, so there is no earlier turn to go back to.
		delete nextRunState.undoableRotations;
		if (!(await saveRunState(nextRunState, runState))) return;
		await onTabChange?.('setup');
	}

	async function generateTurnOrder(): Promise<void> {
		if (!challenge || challenge.isFinished || isSaving) return;

		startIssue = undefined;
		const runState = challenge.runState ?? { initiativeResults: {} };
		const preparation = prepareTurnOrder(
			challenge,
			runState.initiativeResults,
			runState.tieDecisions
		);
		onMissingInitiativeChange?.(
			preparation.status === 'missing-results' ? preparation.turnIds : []
		);
		if (preparation.status !== 'generated') {
			startIssue = preparation;
			return;
		}

		const snapshotChallenge = $state.snapshot(challenge);
		const nextRunState: ChallengeRunState = {
			...(snapshotChallenge.runState ?? { initiativeResults: {} }),
			generatedTurnOrder: [...preparation.order]
		};
		if (runState.tieDecisions !== undefined) {
			nextRunState.tieDecisions = pruneTieDecisions(
				challenge,
				runState.initiativeResults,
				runState.tieDecisions
			);
		}
		await saveRunState(nextRunState, challenge.runState);
	}

	async function advanceToNextTurn(): Promise<void> {
		if (!challenge?.runState?.generatedTurnOrder || challenge.isFinished || isSaving) return;

		const previousRunState = challenge.runState;
		let currentRunState: DeepReadonly<ChallengeRunState> = $state.snapshot(previousRunState);
		if (isEditing) {
			// Next turn ends editing: complete Spawn from the freshly regenerated order.
			const preparation = prepareSpawnEditRunState($state.snapshot(challenge));
			if (preparation.status !== 'ready') return;
			const finishedRunState = preparation.runState;
			delete finishedRunState.spawnEdit;
			currentRunState = finishedRunState;
		}
		const nextRunState = advanceTurn(currentRunState, hiddenTurnIds);
		await saveRunState(nextRunState, previousRunState);
	}

	async function retreatToPreviousTurn(): Promise<void> {
		if (!challenge?.runState?.generatedTurnOrder || challenge.isFinished || isSaving || isEditing)
			return;

		const previousRunState = challenge.runState;
		const nextRunState = retreatTurn($state.snapshot(previousRunState), hiddenTurnIds);
		await saveRunState(nextRunState, previousRunState);
	}

	async function updateCreatureVisibility(creatureId: StableId, isHidden: boolean): Promise<void> {
		if (!challenge || challenge.isFinished) return;
		const creature = challenge.creatures.find((item) => item.id === creatureId);
		if (!creature || creature.isHidden === isHidden) return;

		const isCreatureHiddenBeforeUpdate = creature.isHidden;
		creature.isHidden = isHidden;
		try {
			if (sharedChallenge && onSave) await onSave();
			else await enqueueSave($state.snapshot(challenge));
			await publishLiveSessionUpdate();
		} catch {
			creature.isHidden = isCreatureHiddenBeforeUpdate;
			hasSaveError = true;
		}
	}
</script>

<ViewPage
	title={loadStatus === 'ready' && challenge
		? challenge.name || 'Untitled challenge'
		: 'Turn order'}
	actions={titleActions}
>
	{#if loadStatus === 'loading'}
		<p>Loading challenge…</p>
	{:else if loadStatus === 'ready' && challenge}
		<div
			class="run-layout"
			data-text-field-focused={isTextFieldFocused ? 'true' : undefined}
			onfocusin={handleRunFocusIn}
			onfocusout={handleRunFocusOut}
			use:publishStickyFooterHeight
		>
			<section class="run-controls" aria-label="Challenge controls and status">
				{#if generatedOrderDisplay}
					<p>Spawns: {challenge.runState?.spawnCount ?? 0}</p>
				{/if}
				{#if generatedOrderDisplay?.hasUnknownTurnIds}
					<p role="status">
						Some saved turns are no longer in this challenge and are omitted from the turn order.
					</p>
				{/if}
				{#if clampedTurnIds.length > 0}
					<p role="status">Some placement values exceed the available order and were clamped.</p>
					<ul aria-label="Turns with clamped placement">
						{#each clampedTurnIds as turnId (turnId)}
							<li>{turnDisplayLookup.get(turnId)?.label ?? 'Unknown turn'}</li>
						{/each}
					</ul>
				{/if}

				{#if generationIssue?.status === 'missing-results'}
					<ErrorDisplay
						message="Turn order cannot be generated until every rolling turn has a result."
					/>
					<ul aria-label="Turns missing initiative results">
						{#each generationIssue.turnIds as turnId (turnId)}
							<li>{turnDisplayLookup.get(turnId)?.label ?? 'Unknown turn'}</li>
						{/each}
					</ul>
				{:else if generationIssue?.status === 'unresolved-ties'}
					<ErrorDisplay
						message="Turn order cannot be generated until tied turns in the same faction are ordered on the Roll tab."
					/>
					<ul aria-label="Unresolved initiative ties">
						{#each generationIssue.groups as group (group.join())}
							<li>
								{group
									.map((turnId) => turnDisplayLookup.get(turnId)?.label ?? 'Unknown turn')
									.join(', ')}
							</li>
						{/each}
					</ul>
				{:else if generationIssue?.status === 'placement-error'}
					<ErrorDisplay message="Turn placement could not be resolved." />
					<ul aria-label="Turns with invalid placement">
						{#each generationIssue.turnIds as turnId (turnId)}
							<li>{turnDisplayLookup.get(turnId)?.label ?? 'Unknown turn'}</li>
						{/each}
					</ul>
				{/if}

				<ActionControlGroup>
					<ActionControlGroupItem sizingLabels={['Start challenge']}>
						<ActionControl
							disabled={challenge.isFinished ||
								isSaving ||
								!!challenge.runState?.generatedTurnOrder}
							onclick={generateTurnOrder}
						>
							Start challenge
						</ActionControl>
					</ActionControlGroupItem>
					<ActionControlGroupItem>
						<ActionControl
							disabled={challenge.isFinished ||
								!generatedOrderDisplay ||
								isSaving ||
								isEditing ||
								(challenge.runState?.undoableRotations ?? 0) <= 0}
							onclick={retreatToPreviousTurn}
						>
							Previous turn
						</ActionControl>
					</ActionControlGroupItem>
					<div class="next-turn-control">
						<ActionControlGroupItem>
							<ActionControl
								disabled={challenge.isFinished ||
									!generatedOrderDisplay ||
									isSaving ||
									(isEditing && spawnEditPreparation?.status !== 'ready')}
								onclick={advanceToNextTurn}
							>
								Next turn
							</ActionControl>
						</ActionControlGroupItem>
					</div>
					<ActionControlGroupItem>
						<ActionControl
							disabled={challenge.isFinished ||
								!generatedOrderDisplay ||
								isSaving ||
								isEditing ||
								!isSpawnCurrent}
							onclick={startEditing}
						>
							Edit Challenge
						</ActionControl>
					</ActionControlGroupItem>
					<ActionControlGroupItem>
						<ActionControl
							variant="danger"
							id="end-challenge-button"
							disabled={challenge.isFinished || isSaving}
							onclick={finishChallenge}
						>
							End Challenge
						</ActionControl>
					</ActionControlGroupItem>
				</ActionControlGroup>
				{#if challenge.isFinished}
					<p id="challenge-finished-status" role="status" tabindex="-1">
						Challenge ended. This challenge is read-only.
					</p>
				{/if}
				{#if hasSaveError}
					<ErrorDisplay message="Changes could not be saved." />
				{/if}
			</section>

			{#if generatedOrderDisplay}
				<section class="turn-cards" aria-label="Turn cards">
					<TurnOrderList
						items={generatedOrderDisplay.items}
						onVisibilityChange={challenge.isFinished ? undefined : updateCreatureVisibility}
					/>
				</section>
			{/if}
			<section class="live-session" aria-label="Live session">
				<h2>Live session</h2>
				{#if liveSession}
					<p>Viewer code: <output>{liveSession.viewerCode}</output></p>
				{:else if savedLiveSessionCredential}
					<p>A saved live session could not be resumed.</p>
				{:else}
					<p>Start a live session to let viewers join this challenge.</p>
					<ActionControl
						disabled={!generatedOrderDisplay || isLoadingLiveSession || isStartingLiveSession}
						onclick={startLiveSession}
					>
						{isStartingLiveSession ? 'Starting…' : 'Start live session'}
					</ActionControl>
				{/if}
				{#if liveSession || savedLiveSessionCredential}
					<ActionControlGroup>
						<ActionControlGroupItem
							sizingLabels={['Regenerate viewer code', 'Regenerating…', 'Retry session resume']}
						>
							{#if liveSession}
								<ActionControl
									disabled={!savedLiveSessionCredential || isRegeneratingViewerCode}
									onclick={regenerateLiveSessionViewerCode}
								>
									{isRegeneratingViewerCode ? 'Regenerating…' : 'Regenerate viewer code'}
								</ActionControl>
							{:else}
								<ActionControl
									disabled={!generatedOrderDisplay || isLoadingLiveSession}
									onclick={resumeSavedLiveSession}
								>
									Retry session resume
								</ActionControl>
							{/if}
						</ActionControlGroupItem>
						<ActionControlGroupItem sizingLabels={['End live session', 'Ending…']}>
							<ActionControl disabled={isEndingLiveSession} onclick={endCurrentLiveSession}>
								{isEndingLiveSession ? 'Ending…' : 'End live session'}
							</ActionControl>
						</ActionControlGroupItem>
					</ActionControlGroup>
				{/if}
				{#if liveSessionErrorDetails}
					<ErrorDisplay
						message="The live session could not be started, resumed, or ended."
						details={liveSessionErrorDetails}
					/>
				{/if}
			</section>
		</div>
	{:else}
		{#if loadStatus === 'not-found'}
			<ErrorDisplay message="The challenge was not found." />
		{:else}
			<ErrorDisplay message="The challenge could not be loaded." />
		{/if}
		<ActionControl href={resolve('/challenges')}>Return to challenges</ActionControl>
	{/if}
</ViewPage>

<style>
	.run-layout {
		display: grid;
		grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
		grid-template-areas:
			'controls cards'
			'live cards';
		grid-template-rows: auto 1fr;
		align-items: start;
		gap: clamp(24px, 4vw, 48px);
	}

	.run-layout > * {
		min-width: 0;
	}

	.run-controls {
		grid-area: controls;
	}

	.turn-cards {
		grid-area: cards;
	}

	.live-session {
		grid-area: live;
	}

	.next-turn-control {
		display: contents;
	}

	@media (max-width: 759px) {
		.run-layout {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas:
				'controls'
				'cards'
				'live';
			grid-template-rows: auto;
		}

		.next-turn-control {
			display: block;
			position: fixed;
			z-index: 20;
			inset-inline: 0;
			bottom: 0;
			box-sizing: border-box;
			width: 100%;
			padding: 8px 20px calc(8px + env(safe-area-inset-bottom, 0px));
			background: var(--color-background);
			border-top: 1px solid var(--color-border);
		}

		.run-layout[data-text-field-focused='true'] .next-turn-control {
			visibility: hidden;
			pointer-events: none;
		}
	}
</style>
