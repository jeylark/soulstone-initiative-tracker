import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { afterEach, assert, beforeEach, describe, expect, it, vi } from 'vitest';
import challengePage from './+page.svelte';
import * as challengeLibrary from '#lib/data';
import { CHALLENGE_FORMAT_VERSION, loadChallengeLibrary, saveChallengeToLibrary } from '#lib/data';
import { ariaTurnId, rookTurnId, createRunChallenge } from './run';
import {
	createSetupChallenge,
	createSpawnEditChallenge,
	seedStoredChallengeLibrary
} from '#routes/challenges';

const { mockedPage, mockedGoto } = vi.hoisted(() => ({
	mockedPage: {
		params: {} as Record<string, string>,
		url: new URL('http://localhost/')
	},
	mockedGoto: vi.fn()
}));

vi.mock('$app/state', () => ({ page: mockedPage }));
vi.mock('$app/navigation', () => ({ goto: mockedGoto }));

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

beforeEach(async () => {
	vi.stubGlobal('indexedDB', new IDBFactory());
	vi.stubGlobal(
		'ResizeObserver',
		class implements ResizeObserver {
			observe(): void {}
			unobserve(): void {}
			disconnect(): void {}
			takeRecords(): ResizeObserverEntry[] {
				return [];
			}
		}
	);
	vi.stubGlobal('requestAnimationFrame', () => 1);
	vi.stubGlobal('cancelAnimationFrame', vi.fn());
	const challenge = createSetupChallenge();
	challenge.name = 'Tab navigation';
	await saveChallengeToLibrary(challenge);
	mockedPage.params = { challengeId: challenge.id };
	mockedPage.url = new URL(`http://localhost/challenges/${challenge.id}`);
	mockedGoto.mockImplementation((url: URL | string) => {
		mockedPage.url = new URL(url.toString(), 'http://localhost');
		// SvelteKit resets focus to the body when a navigation finishes.
		if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
		return Promise.resolve();
	});
});

describe('challenge workflow tabs', () => {
	it('keeps a finished Spawn edit unchanged while viewing its tabs', async () => {
		const challenge = createSpawnEditChallenge();
		challenge.isFinished = true;
		challenge.runState!.spawnEdit!.newCreatureIds.push(challenge.creatures[0]!.id);
		challenge.runState!.spawnEdit!.lockedInitiativeTurnIds = [];
		await saveChallengeToLibrary(challenge);
		render(challengePage);

		expect(
			(await screen.findByRole('textbox', { name: 'Challenge name' })).matches(':disabled')
		).toBe(true);
		expect(screen.getByRole('button', { name: 'Add NPC Type' }).matches(':disabled')).toBe(true);
		expect(screen.getByRole('checkbox', { name: 'Is hidden Aria' }).matches(':disabled')).toBe(
			true
		);
		expect(screen.getByRole('textbox', { name: 'Character name: Aria' }).matches(':disabled')).toBe(
			true
		);

		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));
		expect(
			(await screen.findByRole('spinbutton', { name: 'Initiative for Aria' })).matches(':disabled')
		).toBe(true);
		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		for (const name of [
			'Start challenge',
			'Previous turn',
			'Next turn',
			'Edit Challenge',
			'End Challenge'
		]) {
			expect((await screen.findByRole('button', { name })).matches(':disabled')).toBe(true);
		}
		expect(screen.queryByRole('checkbox', { name: 'Hidden from viewers: Aria' })).toBeNull();
		await new Promise((resolve) => setTimeout(resolve, 350));
		expect((await loadChallengeLibrary()).challenges).toEqual([challenge]);
	});

	it('offers a backup and migrates an older library on direct challenge entry', async () => {
		const challenge = createSetupChallenge();
		mockedPage.params = { challengeId: challenge.id };
		await seedStoredChallengeLibrary({ formatVersion: 1, challenges: [challenge] });
		const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);

		render(challengePage);

		expect(await screen.findByRole('textbox', { name: 'Challenge name' })).toBeTruthy();
		expect(confirm).toHaveBeenCalledOnce();
		expect(confirm).toHaveBeenCalledWith(expect.stringContaining('needs an update'));
		expect((await loadChallengeLibrary()).challenges).toEqual([challenge]);
	});

	it('uses the small Download action beside each workflow title', async () => {
		const challenge = createRunChallenge();
		await saveChallengeToLibrary(challenge);
		render(challengePage);

		let download = await screen.findByRole('button', { name: 'Download' });
		expect(download.classList.contains('action-control--primary')).toBe(true);
		expect(download.classList.contains('action-control--small')).toBe(true);
		let heading = await screen.findByRole('heading', { level: 1, name: 'Challenge setup' });
		expect(download.closest('.view-page-heading')).toBe(heading.closest('.view-page-heading'));

		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));
		heading = await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' });
		download = screen.getByRole('button', { name: 'Download' });
		expect(download.classList.contains('action-control--primary')).toBe(true);
		expect(download.classList.contains('action-control--small')).toBe(true);
		expect(download.closest('.view-page-heading')).toBe(heading.closest('.view-page-heading'));

		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		heading = await screen.findByRole('heading', { level: 1, name: 'Turn order' });
		download = screen.getByRole('button', { name: 'Download' });
		expect(download.classList.contains('action-control--primary')).toBe(true);
		expect(download.classList.contains('action-control--small')).toBe(true);
		expect(download.closest('.view-page-heading')).toBe(heading.closest('.view-page-heading'));
	});

	it('ends a challenge after confirmation and saves the finished state', async () => {
		const challenge = createRunChallenge();
		await saveChallengeToLibrary(challenge);
		const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
		render(challengePage);

		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'End Challenge' }));

		expect(confirm).toHaveBeenCalledWith('End this challenge? It will become read-only.');
		await waitFor(async () =>
			expect((await loadChallengeLibrary()).challenges[0]?.isFinished).toBe(true)
		);
		expect(document.activeElement).toBe(
			screen.getByText('Challenge ended. This challenge is read-only.')
		);
		expect(
			(screen.getByRole('button', { name: 'End Challenge' }) as HTMLButtonElement).disabled
		).toBe(true);
	});

	it('does not end a challenge when confirmation is declined', async () => {
		const challenge = createRunChallenge();
		await saveChallengeToLibrary(challenge);
		const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
		render(challengePage);

		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'End Challenge' }));

		expect(confirm).toHaveBeenCalledOnce();
		expect((await loadChallengeLibrary()).challenges[0]?.isFinished).toBe(false);
	});

	it('keeps a challenge unfinished and reports an error when saving fails', async () => {
		const challenge = createRunChallenge();
		await saveChallengeToLibrary(challenge);
		vi.spyOn(window, 'confirm').mockReturnValue(true);
		render(challengePage);

		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		vi.spyOn(challengeLibrary, 'saveChallengeToLibrary').mockRejectedValueOnce(
			new Error('Storage unavailable.')
		);
		await fireEvent.click(await screen.findByRole('button', { name: 'End Challenge' }));

		expect(await screen.findAllByText('Changes could not be saved.')).not.toHaveLength(0);
		expect(challenge.isFinished).toBe(false);
		await waitFor(() =>
			expect(document.activeElement).toBe(screen.getByRole('button', { name: 'End Challenge' }))
		);
		expect((await loadChallengeLibrary()).challenges[0]?.isFinished).toBe(false);
	});

	it('renders a full label and a decorative icon on each tab while keeping accessible names', async () => {
		render(challengePage);
		await screen.findByRole('textbox', { name: 'Challenge name' });

		for (const name of ['Setup', 'Roll', 'Run']) {
			const tab = screen.getByRole('tab', { name });
			expect(tab.getAttribute('aria-label')).toBe(name);
			expect(tab.getAttribute('title')).toBe(name);
			expect(tab.querySelector('.tab-label')?.textContent).toBe(name);
			const icon = tab.querySelector('.tab-label-icon');
			expect(icon?.getAttribute('aria-hidden')).toBe('true');
			expect(icon?.querySelector('svg')).not.toBeNull();
		}
		expect(screen.getAllByRole('tab').map((tab) => tab.getAttribute('aria-label'))).toEqual([
			'Setup',
			'Roll',
			'Run'
		]);
	});

	it('marks the label of every inactive tab as collapsible on mobile', async () => {
		render(challengePage);
		await screen.findByRole('textbox', { name: 'Challenge name' });

		for (const tab of screen.getAllByRole('tab')) {
			const isActive = tab.getAttribute('aria-selected') === 'true';
			expect(tab.querySelector('.tab-label')?.classList.contains('tab-label--collapsible')).toBe(
				!isActive
			);
		}
	});

	it('places the decorative icon after the label on every tab', async () => {
		render(challengePage);
		await screen.findByRole('textbox', { name: 'Challenge name' });

		for (const name of ['Setup', 'Roll', 'Run']) {
			const tab = screen.getByRole('tab', { name });
			const label = tab.querySelector('.tab-label');
			const icon = tab.querySelector('.tab-label-icon');
			expect(label).not.toBeNull();
			expect(icon).not.toBeNull();
			expect(label!.compareDocumentPosition(icon!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		}
	});

	it('shows icons on every tab and hides inactive labels only while the tabs overflow', async () => {
		render(challengePage);
		await screen.findByRole('textbox', { name: 'Challenge name' });
		const source = readFileSync('src/routes/challenges/[challengeId]/+page.svelte', 'utf8');
		expect(source).not.toMatch(/\.tab-label-icon\s*\{[^}]*display:\s*none\s*;/s);
		expect(source).toMatch(/\.tab-label-icon\s*\{[^}]*display:\s*inline-flex\s*;/s);
		expect(source).toMatch(
			/\.workflow-tabs\[data-inactive-labels-hidden\]\s+\.tab-label--collapsible\s*\{[^}]*display:\s*none\s*;/s
		);
		expect(source).not.toMatch(/@media[^{]*\{[^@]*\.tab-label--collapsible/s);
		expect(screen.getByRole('tablist').classList.contains('workflow-tabs')).toBe(true);
	});

	it('hides the selected label too, but only when the inactive labels are not enough', async () => {
		render(challengePage);
		await screen.findByRole('textbox', { name: 'Challenge name' });
		const source = readFileSync('src/routes/challenges/[challengeId]/+page.svelte', 'utf8');
		expect(source).toMatch(
			/\.workflow-tabs\[data-labels-hidden\]\s+\.tab-label\s*\{[^}]*display:\s*none\s*;/s
		);
		expect(source).toMatch(
			/use:shrinkOnOverflow=\{\{\s*steps:\s*\[\s*attributeStep\('data-inactive-labels-hidden'\)\s*,\s*attributeStep\('data-labels-hidden'\)\s*\]\s*\}\}/
		);
	});

	it('does not add extra space before the first challenge panel', () => {
		const source = readFileSync('src/routes/challenges/[challengeId]/+page.svelte', 'utf8');
		const workflowRule = /\.challenge-workflow\s*\{([^}]*)\}/s.exec(source)?.[1] ?? '';

		expect(workflowRule).not.toMatch(/padding-top/);
	});

	it('renders the tabs as ActionControls with the shared 32px default height', async () => {
		render(challengePage);
		await screen.findByRole('textbox', { name: 'Challenge name' });
		for (const tab of screen.getAllByRole('tab')) {
			expect(tab.classList.contains('action-control')).toBe(true);
			expect(tab.classList.contains('action-control--tab')).toBe(true);
			expect(tab.classList.contains('action-control--small')).toBe(false);
		}
		const source = readFileSync('src/routes/challenges/[challengeId]/+page.svelte', 'utf8');
		expect(source).not.toMatch(/\.workflow-tabs\s+button/);
	});
	it('downloads the challenge as a versioned file with its current run state', async () => {
		const challenge = createRunChallenge();
		challenge.name = 'Saved encounter';
		await saveChallengeToLibrary(challenge);

		const createObjectUrl = vi.fn<typeof URL.createObjectURL>(() => 'blob:challenge');
		const revokeObjectUrl = vi.fn();
		const urlConstructor = class extends URL {};
		Reflect.set(urlConstructor, 'createObjectURL', createObjectUrl);
		Reflect.set(urlConstructor, 'revokeObjectURL', revokeObjectUrl);
		vi.stubGlobal('URL', urlConstructor);
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

		render(challengePage);
		await fireEvent.click(await screen.findByRole('button', { name: 'Download' }));

		await vi.waitFor(() => expect(createObjectUrl).toHaveBeenCalledOnce());
		const downloadedBlob = createObjectUrl.mock.calls[0]?.[0];
		assert(downloadedBlob instanceof Blob);
		const downloadedLibrary = JSON.parse(await downloadedBlob.text());
		expect(downloadedLibrary).toMatchObject({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [
				{
					id: challenge.id,
					name: 'Saved encounter',
					runState: {
						initiativeResults: { [ariaTurnId]: 6, [rookTurnId]: 12 },
						generatedTurnOrder: [
							{ kind: 'turn', turnId: ariaTurnId },
							{ kind: 'turn', turnId: rookTurnId },
							{ kind: 'spawn' }
						]
					}
				}
			]
		});
		expect(revokeObjectUrl).toHaveBeenCalledWith('blob:challenge');
	});

	it('loads a healthy challenge despite an unrelated unreadable record', async () => {
		const challenge = { ...createSetupChallenge(), name: 'Healthy' };
		await seedStoredChallengeLibrary({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [null, challenge]
		});
		render(challengePage);
		expect(await screen.findByRole('textbox', { name: 'Challenge name' })).toBeTruthy();
		expect(screen.getByRole('tab', { name: 'Roll' }).getAttribute('aria-disabled')).toBe('false');
	});

	it('reports the requested unreadable challenge rather than claiming it is missing', async () => {
		const challenge = createSetupChallenge();
		await seedStoredChallengeLibrary({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [{ ...challenge, creatures: null }]
		});
		render(challengePage);
		expect(await screen.findByText('The challenge could not be loaded.')).toBeTruthy();
		await fireEvent.click(screen.getByRole('button', { name: 'Display error details' }));
		expect(screen.getByText(/Expected an array/).textContent).toContain(
			'$.challenges[0].creatures'
		);
	});

	it('blocks Roll and Run for invalid saved progress even if setup fields are valid', async () => {
		const challenge = {
			...createSetupChallenge(),
			name: 'Progress errors',
			runState: { initiativeResults: {}, spawnCount: -1 }
		};
		await saveChallengeToLibrary(challenge);
		render(challengePage);
		expect((await screen.findByRole('tab', { name: 'Roll' })).getAttribute('aria-disabled')).toBe(
			'true'
		);
		expect(screen.getByRole('tab', { name: 'Run' }).getAttribute('aria-disabled')).toBe('true');
	});

	it('switches between Setup, Roll, and Run on the detail page', async () => {
		render(challengePage);

		const setupTab = await screen.findByRole('tab', { name: 'Setup' });
		expect(setupTab.getAttribute('aria-selected')).toBe('true');
		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));
		expect(
			await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' })
		).toBeTruthy();
		expect(screen.getByRole('tab', { name: 'Roll' }).getAttribute('aria-selected')).toBe('true');
		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		expect(await screen.findByRole('heading', { level: 1, name: 'Turn order' })).toBeTruthy();
		expect(screen.getByRole('tab', { name: 'Run' }).getAttribute('aria-selected')).toBe('true');
	});

	it.each([
		['roll', 'Initiative rolling'],
		['run', 'Turn order']
	] as const)('restores the %s panel from the URL', async (tab, heading) => {
		mockedPage.url.searchParams.set('tab', tab);
		render(challengePage);

		expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeTruthy();
		expect(
			screen
				.getByRole('tab', { name: heading === 'Turn order' ? 'Run' : 'Roll' })
				.getAttribute('aria-selected')
		).toBe('true');
	});

	it('falls back to Setup and removes an unknown tab from the URL', async () => {
		mockedPage.url.searchParams.set('tab', 'unknown');
		mockedPage.url.searchParams.set('source', 'test');
		render(challengePage);

		expect(await screen.findByRole('heading', { level: 1, name: 'Challenge setup' })).toBeTruthy();
		await waitFor(() => expect(mockedGoto).toHaveBeenCalledOnce());
		expect(mockedPage.url.searchParams.has('tab')).toBe(false);
		expect(mockedPage.url.searchParams.get('source')).toBe('test');
		expect(mockedGoto.mock.calls[0]?.[1]).toEqual({ ['replace']: true });
	});

	it('falls back to Setup when the URL selects a panel blocked by setup issues', async () => {
		await saveChallengeToLibrary(createSetupChallenge());
		mockedPage.url.searchParams.set('tab', 'run');
		render(challengePage);

		expect(await screen.findByRole('heading', { level: 1, name: 'Challenge setup' })).toBeTruthy();
		await waitFor(() => expect(mockedGoto).toHaveBeenCalledOnce());
		expect(mockedPage.url.searchParams.has('tab')).toBe(false);
	});

	it('shows the panel after saving even when URL navigation is still pending', async () => {
		mockedGoto.mockImplementation(() => new Promise(() => undefined));
		render(challengePage);
		await screen.findByRole('heading', { level: 1, name: 'Challenge setup' });

		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));

		expect(
			await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' })
		).toBeTruthy();
		expect(screen.getByRole('tab', { name: 'Roll' }).getAttribute('aria-selected')).toBe('true');
	});

	it('updates the URL without adding history entries when selecting a panel', async () => {
		mockedPage.url.searchParams.set('source', '[filter]/one & two');
		render(challengePage);
		await screen.findByRole('heading', { level: 1, name: 'Challenge setup' });

		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));
		await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' });
		expect(mockedPage.url.pathname).toBe(`/challenges/${mockedPage.params.challengeId}`);
		expect(mockedPage.url.searchParams.get('tab')).toBe('roll');
		expect(mockedPage.url.searchParams.get('source')).toBe('[filter]/one & two');
		const [, navigationOptions] = mockedGoto.mock.calls.at(-1) as [
			URL | string,
			Record<string, unknown>
		];
		expect(navigationOptions).toEqual({ ['replace']: true });

		await fireEvent.click(screen.getByRole('tab', { name: 'Setup' }));
		await screen.findByRole('heading', { level: 1, name: 'Challenge setup' });
		expect(mockedPage.url.searchParams.has('tab')).toBe(false);
		expect(mockedPage.url.searchParams.get('source')).toBe('[filter]/one & two');
		expect(mockedGoto.mock.calls.at(-1)?.[1]).toEqual({ ['replace']: true });
	});

	it('removes the query string when returning to Setup without other parameters', async () => {
		mockedPage.url.searchParams.set('tab', 'roll');
		render(challengePage);
		await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' });

		await fireEvent.click(screen.getByRole('tab', { name: 'Setup' }));
		await screen.findByRole('heading', { level: 1, name: 'Challenge setup' });
		expect(mockedPage.url.pathname).toBe(`/challenges/${mockedPage.params.challengeId}`);
		expect(mockedPage.url.search).toBe('');
		expect(mockedGoto.mock.calls.at(-1)?.[1]).toEqual({ ['replace']: true });
	});

	it('keeps the selected panel and URL when saving fails before a tab switch', async () => {
		render(challengePage);
		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await screen.findByRole('heading', { level: 1, name: 'Turn order' });
		vi.spyOn(challengeLibrary, 'saveChallengeToLibrary').mockRejectedValueOnce(
			new Error('Save failed')
		);

		await fireEvent.click(screen.getByRole('tab', { name: 'Setup' }));
		await screen.findByText('Changes could not be saved.');
		expect(screen.getByRole('tab', { name: 'Run' }).getAttribute('aria-selected')).toBe('true');
		expect(mockedPage.url.searchParams.get('tab')).toBe('run');
		expect(mockedGoto).toHaveBeenCalledOnce();
	});

	it('keeps workflow navigation available after the challenge starts', async () => {
		const challenge = createSetupChallenge();
		challenge.name = 'Running challenge';
		challenge.runState = {
			initiativeResults: {},
			generatedTurnOrder: [{ kind: 'spawn' }]
		};
		await saveChallengeToLibrary(challenge);

		render(challengePage);

		const challengeName = (await screen.findByRole('textbox', {
			name: 'Challenge name'
		})) as HTMLInputElement;
		expect(challengeName.matches(':disabled')).toBe(true);
		for (const tabName of ['Roll', 'Run']) {
			expect(screen.getByRole('tab', { name: tabName }).getAttribute('aria-disabled')).toBe(
				'false'
			);
		}

		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));
		expect(
			await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' })
		).toBeTruthy();
		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		expect(await screen.findByRole('heading', { level: 1, name: 'Turn order' })).toBeTruthy();
	});

	it('saves Setup edits before switching tabs and restores them on return', async () => {
		render(challengePage);
		await screen.findByRole('textbox', { name: 'Challenge name' });
		await fireEvent.input(screen.getByRole('textbox', { name: 'Challenge name' }), {
			target: { value: 'One session' }
		});
		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));

		await waitFor(async () => {
			expect((await loadChallengeLibrary()).challenges[0]?.name).toBe('One session');
		});
		await fireEvent.click(screen.getByRole('tab', { name: 'Setup' }));
		const restoredInput = await screen.findByRole('textbox', { name: 'Challenge name' });
		expect((restoredInput as HTMLInputElement).value).toBe('One session');
	});

	it('keeps the user in Setup when setup values are invalid', async () => {
		const invalidChallenge = createSetupChallenge();
		await saveChallengeToLibrary(invalidChallenge);
		render(challengePage);

		const rollTab = await screen.findByRole('tab', { name: 'Roll' });
		expect(rollTab.getAttribute('aria-disabled')).toBe('true');
		expect(screen.getByRole('tab', { name: 'Setup' }).getAttribute('aria-disabled')).toBe('false');
		expect(rollTab.closest('.workflow-tabs')).toBeTruthy();
		const source = readFileSync('src/lib/components/action-control/ActionControl.svelte', 'utf8');
		expect(source).toMatch(
			/\.action-control--tab\[aria-disabled=['"]true['"]\]\s*\{[^}]*color:\s*color-mix\(/s
		);
		expect(source).toMatch(
			/\.action-control--tab\[aria-disabled=['"]true['"]\]\s*\{[^}]*cursor:\s*not-allowed\s*;/s
		);
		await fireEvent.click(rollTab);

		expect(screen.getByRole('heading', { level: 1, name: 'Challenge setup' })).toBeTruthy();
		expect(rollTab.getAttribute('aria-selected')).toBe('false');

		const runTab = screen.getByRole('tab', { name: 'Run' });
		expect(runTab.getAttribute('aria-disabled')).toBe('true');
		await fireEvent.click(runTab);
		expect(screen.getByRole('heading', { level: 1, name: 'Challenge setup' })).toBeTruthy();

		await fireEvent.input(screen.getByRole('textbox', { name: 'Challenge name' }), {
			target: { value: 'Valid challenge' }
		});
		expect(rollTab.getAttribute('aria-disabled')).toBe('false');
		expect(runTab.getAttribute('aria-disabled')).toBe('false');
	});

	it('shows the current Setup validation count and removes it when fixed', async () => {
		await saveChallengeToLibrary(createSetupChallenge());
		render(challengePage);

		const setupTab = await screen.findByRole('tab', { name: 'Setup' });
		expect(setupTab.querySelector('.validation-count')?.textContent).toBe('1');
		const validationDescriptionId = setupTab.getAttribute('aria-describedby');
		assert(validationDescriptionId);
		expect(document.getElementById(validationDescriptionId)?.textContent).toBe(
			'1 validation error'
		);

		await fireEvent.input(screen.getByRole('textbox', { name: 'Challenge name' }), {
			target: { value: 'Valid challenge' }
		});
		expect(setupTab.querySelector('.validation-count')).toBeNull();
		expect(setupTab.getAttribute('aria-describedby')).toBeNull();
	});

	it('shows invalid Roll input counts and clears the count when leaving Roll', async () => {
		const challenge = createRunChallenge();
		challenge.runState = { initiativeResults: { [ariaTurnId]: 6, [rookTurnId]: 12 } };
		await saveChallengeToLibrary(challenge);
		render(challengePage);
		await fireEvent.click(await screen.findByRole('tab', { name: 'Roll' }));
		await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' });

		const rollTab = screen.getByRole('tab', { name: 'Roll' });
		const input = screen.getByRole('spinbutton', { name: 'Initiative for Aria' });
		await fireEvent.input(input, { target: { value: '1.5' } });
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('1');

		await fireEvent.input(input, { target: { value: '8' } });
		expect(rollTab.querySelector('.validation-count')).toBeNull();
		await fireEvent.input(input, { target: { value: '1.5' } });
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('1');
		await fireEvent.click(screen.getByRole('tab', { name: 'Setup' }));
		await screen.findByRole('heading', { level: 1, name: 'Challenge setup' });
		expect(rollTab.querySelector('.validation-count')).toBeNull();

		await fireEvent.click(rollTab);
		await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' });
		expect(rollTab.querySelector('.validation-count')).toBeNull();
	});

	it('shows missing initiative results on Roll until they are corrected', async () => {
		const challenge = createRunChallenge();
		challenge.runState = { initiativeResults: {} };
		await saveChallengeToLibrary(challenge);
		render(challengePage);
		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));

		const rollTab = screen.getByRole('tab', { name: 'Roll' });
		const runTab = screen.getByRole('tab', { name: 'Run' });
		expect(rollTab.querySelector('.validation-count')).toBeNull();
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('2');
		expect(runTab.querySelector('.validation-count')).toBeNull();
		const descriptionId = rollTab.getAttribute('aria-describedby');
		assert(descriptionId);
		expect(document.getElementById(descriptionId)?.textContent).toBe('2 validation errors');

		await fireEvent.click(rollTab);
		await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' });
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('2');
		const ariaInput = screen.getByRole('spinbutton', {
			name: 'Initiative for Aria'
		}) as HTMLInputElement;
		const rookInput = screen.getByRole('spinbutton', {
			name: 'Initiative for Rook'
		}) as HTMLInputElement;
		for (const input of [ariaInput, rookInput]) {
			const errorId = input.getAttribute('aria-describedby');
			assert(errorId);
			expect(document.getElementById(errorId)?.textContent).toBe('Initiative result is required.');
		}
		await fireEvent.input(ariaInput, { target: { value: '1.5' } });
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('2');
		const ariaErrorId = ariaInput.getAttribute('aria-describedby');
		assert(ariaErrorId);
		expect(document.getElementById(ariaErrorId)?.textContent).toBe(
			'Enter a non-negative whole number.'
		);
		await fireEvent.input(ariaInput, { target: { value: '8' } });
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('1');
		const rookErrorId = rookInput.getAttribute('aria-describedby');
		assert(rookErrorId);
		expect(document.getElementById(rookErrorId)?.textContent).toBe(
			'Initiative result is required.'
		);
		await fireEvent.input(ariaInput, { target: { value: '1.5' } });
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('2');
		await fireEvent.input(ariaInput, { target: { value: '8' } });
		await fireEvent.input(rookInput, { target: { value: '10' } });
		expect(rollTab.querySelector('.validation-count')).toBeNull();
		expect(rollTab.getAttribute('aria-describedby')).toBeNull();
		await fireEvent.click(runTab);
		await screen.findByRole('heading', { level: 1, name: 'Turn order' });
		expect(runTab.querySelector('.validation-count')).toBeNull();
	});

	it('updates missing app results and replaces them on a generation retry', async () => {
		const challenge = createRunChallenge();
		const rook = challenge.creatures[1];
		assert(rook?.kind === 'character');
		rook.initiativeStat = 0;
		rook.turns[0]!.initiative = { kind: 'roll', mode: 'app' };
		challenge.runState = { initiativeResults: {} };
		await saveChallengeToLibrary(challenge);
		render(challengePage);
		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));

		const rollTab = screen.getByRole('tab', { name: 'Roll' });
		const runTab = screen.getByRole('tab', { name: 'Run' });
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('2');
		await fireEvent.click(rollTab);
		await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' });
		const rookRollButton = screen.getByRole('button', { name: 'Roll initiative for Rook' });
		const rookErrorId = rookRollButton.getAttribute('aria-describedby');
		assert(rookErrorId);
		expect(document.getElementById(rookErrorId)?.textContent).toBe(
			'Initiative result is required.'
		);
		await fireEvent.click(await screen.findByRole('button', { name: 'Roll all remaining' }));
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('1');
		await fireEvent.click(runTab);
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('1');
		expect(runTab.querySelector('.validation-count')).toBeNull();
		await fireEvent.click(rollTab);
		await fireEvent.input(await screen.findByRole('spinbutton', { name: 'Initiative for Aria' }), {
			target: { value: '8' }
		});
		expect(rollTab.querySelector('.validation-count')).toBeNull();
		await fireEvent.click(runTab);
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));
		await waitFor(() =>
			expect(
				(screen.getByRole('button', { name: 'Next turn' }) as HTMLButtonElement).disabled
			).toBe(false)
		);
		expect(rollTab.querySelector('.validation-count')).toBeNull();
	});

	it('keeps unresolved tie counts on Run', async () => {
		const challenge = createRunChallenge();
		challenge.runState = { initiativeResults: { [ariaTurnId]: 9, [rookTurnId]: 9 } };
		await saveChallengeToLibrary(challenge);
		render(challengePage);
		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));
		expect(
			screen.getByRole('tab', { name: 'Run' }).querySelector('.validation-count')?.textContent
		).toBe('1');
		expect(screen.getByRole('tab', { name: 'Roll' }).querySelector('.validation-count')).toBeNull();
	});

	it('removes missing-result badges when the reported turns are removed in Setup', async () => {
		const challenge = createRunChallenge();
		challenge.runState = { initiativeResults: {} };
		await saveChallengeToLibrary(challenge);
		render(challengePage);
		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));
		const rollTab = screen.getByRole('tab', { name: 'Roll' });
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('2');

		await fireEvent.click(screen.getByRole('tab', { name: 'Setup' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'Remove Turn 1 for Aria' }));
		expect(rollTab.querySelector('.validation-count')?.textContent).toBe('1');
		await fireEvent.click(screen.getByRole('button', { name: 'Remove Turn 1 for Rook' }));
		expect(rollTab.querySelector('.validation-count')).toBeNull();
	});

	it('supports keyboard navigation between tabs', async () => {
		render(challengePage);
		const setupTab = await screen.findByRole('tab', { name: 'Setup' });
		await fireEvent.keyDown(setupTab, { key: 'ArrowRight' });

		const rollTab = screen.getByRole('tab', { name: 'Roll' });
		expect(
			await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' })
		).toBeTruthy();
		await waitFor(() => expect(rollTab.getAttribute('aria-selected')).toBe('true'));
		await waitFor(() => expect(mockedGoto).toHaveBeenCalled());
		await waitFor(() => expect(document.activeElement).toBe(rollTab));
	});

	it('keeps focus on an activated tab after the URL navigation resets focus', async () => {
		render(challengePage);
		await screen.findByRole('heading', { level: 1, name: 'Challenge setup' });
		const rollTab = screen.getByRole('tab', { name: 'Roll' });
		rollTab.focus();

		await fireEvent.click(rollTab);

		await screen.findByRole('heading', { level: 1, name: 'Initiative rolling' });
		await waitFor(() => expect(mockedGoto).toHaveBeenCalled());
		await waitFor(() => expect(document.activeElement).toBe(rollTab));
	});

	it.each(['success', 'failure'])('reflects a pending Run save until %s', async (outcome) => {
		const challenge = createRunChallenge();
		await saveChallengeToLibrary(challenge);
		render(challengePage);
		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await screen.findByRole('heading', { level: 1, name: 'Turn order' });

		const pendingSave = Promise.withResolvers<void>();
		vi.spyOn(challengeLibrary, 'saveChallengeToLibrary').mockReturnValueOnce(pendingSave.promise);
		await fireEvent.click(screen.getByRole('button', { name: 'Next turn' }));

		const setupTab = screen.getByRole('tab', { name: 'Setup' });
		const rollTab = screen.getByRole('tab', { name: 'Roll' });
		const runTab = screen.getByRole('tab', { name: 'Run' });
		expect(setupTab.getAttribute('aria-disabled')).toBe('true');
		expect(rollTab.getAttribute('aria-disabled')).toBe('true');
		expect(runTab.getAttribute('aria-disabled')).toBe('false');
		expect(runTab.getAttribute('aria-selected')).toBe('true');
		await fireEvent.click(setupTab);
		expect(runTab.getAttribute('aria-selected')).toBe('true');

		if (outcome === 'success') pendingSave.resolve();
		else pendingSave.reject(new Error('Save failed'));
		await waitFor(() => {
			expect(setupTab.getAttribute('aria-disabled')).toBe('false');
			expect(rollTab.getAttribute('aria-disabled')).toBe('false');
		});
	});

	it('explains when the requested challenge does not exist', async () => {
		mockedPage.params = { challengeId: '00000000-0000-4000-8000-000000000099' };
		render(challengePage);

		expect(await screen.findByRole('alert')).toBeTruthy();
		expect(screen.getByText('The challenge was not found.')).toBeTruthy();
		expect(screen.getByRole('link', { name: 'Return to challenges' }).getAttribute('href')).toBe(
			'/challenges'
		);
	});

	it('opens Setup after Edit Challenge saves the editing state', async () => {
		const challenge = createRunChallenge();
		challenge.runState!.generatedTurnOrder = [{ kind: 'spawn' }];
		await saveChallengeToLibrary(challenge);
		mockedPage.params = { challengeId: challenge.id };
		render(challengePage);

		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'Edit Challenge' }));

		expect(await screen.findByRole('heading', { level: 1, name: 'Challenge setup' })).toBeTruthy();
		const saved = (await loadChallengeLibrary()).challenges.find(
			(item) => item.id === challenge.id
		);
		expect(saved?.runState?.spawnEdit).toEqual({
			newCreatureIds: [],
			newNpcTypeIds: [],
			newTurnIds: [],
			lockedInitiativeTurnIds: [ariaTurnId, rookTurnId]
		});
	});
});

describe('Spawn editing workflow', () => {
	async function openSpawnChallenge(spawnCount = 1) {
		const challenge = createRunChallenge();
		challenge.runState!.generatedTurnOrder = [{ kind: 'spawn' }];
		challenge.runState!.spawnCount = spawnCount;
		await saveChallengeToLibrary(challenge);
		mockedPage.params = { challengeId: challenge.id };
		render(challengePage);
		return challenge;
	}

	async function savedRunState(challengeId: string) {
		return (await loadChallengeLibrary()).challenges.find((item) => item.id === challengeId)
			?.runState;
	}

	async function startEditingAndAddPlayer() {
		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'Edit Challenge' }));
		await screen.findByRole('heading', { level: 1, name: 'Challenge setup' });
		const players = screen.getByRole('group', { name: 'Players' });
		await fireEvent.click(within(players).getByRole('button', { name: 'Add Player' }));
		await screen.findByRole('textbox', { name: 'Character name: Player 1' });
	}

	function button(name: string): HTMLButtonElement {
		return screen.getByRole('button', { name }) as HTMLButtonElement;
	}

	it('edits at Spawn, regenerates automatically, then relocks on Next turn', async () => {
		const challenge = await openSpawnChallenge();
		await startEditingAndAddPlayer();

		const aria = screen.getByRole('textbox', { name: 'Character name: Aria' });
		expect((aria as HTMLInputElement).disabled).toBe(true);
		expect(
			(screen.getByRole('textbox', { name: 'Character name: Player 1' }) as HTMLInputElement)
				.disabled
		).toBe(false);

		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));
		const inputs = await screen.findAllByRole('spinbutton', { name: /^Initiative for / });
		const ariaInput = screen.getByRole('spinbutton', { name: 'Initiative for Aria' });
		expect((ariaInput as HTMLInputElement).disabled).toBe(true);
		const newInput = inputs.find((input) => !(input as HTMLInputElement).disabled)!;
		await fireEvent.input(newInput, { target: { value: '15' } });
		await waitFor(async () => {
			const results = (await savedRunState(challenge.id))?.initiativeResults ?? {};
			expect(Object.values(results)).toContain(15);
		});

		await waitFor(async () => {
			const runState = await savedRunState(challenge.id);
			expect(runState?.generatedTurnOrder).toHaveLength(4);
			expect(runState?.generatedTurnOrder?.[0]).toEqual({ kind: 'spawn' });
			expect(runState?.spawnEdit).toBeDefined();
			expect(runState?.spawnCount).toBe(1);
		});

		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		await screen.findByRole('heading', { level: 1, name: 'Turn order' });
		expect(screen.queryByRole('button', { name: 'Calculate Turn Order' })).toBeNull();
		expect(button('Next turn').disabled).toBe(false);
		expect(button('Edit Challenge').disabled).toBe(true);
		await fireEvent.click(button('Next turn'));

		await waitFor(async () => {
			const runState = await savedRunState(challenge.id);
			expect(runState?.spawnEdit).toBeUndefined();
			expect(runState?.spawnCount).toBe(2);
			expect(runState?.generatedTurnOrder?.at(-1)).toEqual({ kind: 'spawn' });
		});

		await fireEvent.click(screen.getByRole('tab', { name: 'Setup' }));
		expect(
			(await screen.findByRole('textbox', { name: 'Challenge name' })).matches(':disabled')
		).toBe(true);
		expect(
			(screen.getByRole('textbox', { name: 'Character name: Player 1' }) as HTMLInputElement)
				.disabled
		).toBe(true);
		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));
		const lockedInputs = await screen.findAllByRole('spinbutton', { name: /^Initiative for / });
		expect(lockedInputs.every((input) => (input as HTMLInputElement).disabled)).toBe(true);
	});

	it('shows a Setup visibility change of a new creature in the regenerated turn order', async () => {
		await openSpawnChallenge();
		await startEditingAndAddPlayer();

		await fireEvent.click(screen.getByRole('checkbox', { name: 'Is hidden Player 1' }));
		await fireEvent.click(screen.getByRole('tab', { name: 'Roll' }));
		const inputs = await screen.findAllByRole('spinbutton', { name: /^Initiative for / });
		const newInput = inputs.find((input) => !(input as HTMLInputElement).disabled)!;
		await fireEvent.input(newInput, { target: { value: '15' } });
		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		await screen.findByRole('heading', { level: 1, name: 'Turn order' });

		const list = await screen.findByRole('list', { name: 'Generated turn order' });
		await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(4));
		const card = within(list)
			.getAllByRole('listitem')
			.find((item) =>
				item.querySelector('.turn-order-creature-name')?.textContent?.startsWith('Player 1')
			)!;
		expect(
			(
				within(card).getByRole('checkbox', {
					name: 'Hidden from viewers: Player 1'
				}) as HTMLInputElement
			).checked
		).toBe(true);
		expect(card.querySelector('.turn-order-card-tone')?.classList.contains('is-hidden')).toBe(true);
	});

	it('regenerates an outdated order as soon as editing is open with valid data', async () => {
		const challenge = await openSpawnChallenge();
		await fireEvent.click(await screen.findByRole('tab', { name: 'Run' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'Edit Challenge' }));
		await screen.findByRole('heading', { level: 1, name: 'Challenge setup' });

		await waitFor(async () => {
			const runState = await savedRunState(challenge.id);
			expect(runState?.generatedTurnOrder).toEqual([
				{ kind: 'spawn' },
				{ kind: 'turn', turnId: rookTurnId },
				{ kind: 'turn', turnId: ariaTurnId }
			]);
			expect(runState?.spawnEdit).toBeDefined();
		});
	});

	it('keeps permissions and locks after reloading mid-edit', async () => {
		const challenge = await openSpawnChallenge();
		await startEditingAndAddPlayer();
		await waitFor(async () =>
			expect((await savedRunState(challenge.id))?.spawnEdit?.newCreatureIds).toHaveLength(1)
		);

		cleanup();
		render(challengePage);
		expect(await screen.findByRole('heading', { level: 1, name: 'Challenge setup' })).toBeTruthy();
		expect(
			(
				(await screen.findByRole('textbox', {
					name: 'Character name: Aria'
				})) as HTMLInputElement
			).disabled
		).toBe(true);
		expect(
			(screen.getByRole('textbox', { name: 'Character name: Player 1' }) as HTMLInputElement)
				.disabled
		).toBe(false);
		expect(
			(screen.getByRole('button', { name: 'Add Faction' }) as HTMLButtonElement).disabled
		).toBe(true);

		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		await screen.findByRole('heading', { level: 1, name: 'Turn order' });
		expect(button('Edit Challenge').disabled).toBe(true);
	});

	it('does not regenerate or finish editing while a new turn has no initiative result', async () => {
		const challenge = await openSpawnChallenge();
		await startEditingAndAddPlayer();
		await waitFor(async () =>
			expect((await savedRunState(challenge.id))?.spawnEdit?.newCreatureIds).toHaveLength(1)
		);
		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		await screen.findByRole('heading', { level: 1, name: 'Turn order' });

		expect(
			await screen.findByText(
				'Turn order cannot be generated until every rolling turn has a result.'
			)
		).toBeTruthy();
		expect(button('Next turn').disabled).toBe(true);
		const runState = await savedRunState(challenge.id);
		expect(runState?.spawnEdit).toBeDefined();
		expect(runState?.spawnCount).toBe(1);
		const newTurnId = runState?.spawnEdit?.newTurnIds[0];
		expect(newTurnId).toBeDefined();
		expect(runState?.generatedTurnOrder).not.toContainEqual({ kind: 'turn', turnId: newTurnId });
	});

	it('marks the Roll tab while a new turn has no initiative result', async () => {
		await openSpawnChallenge();
		await startEditingAndAddPlayer();

		expect((await screen.findByRole('tab', { name: 'Roll' })).textContent).toContain('1');
	});
});

describe('creature visibility shared by Setup and the turn order', () => {
	async function openRunningChallenge(isSpawnEditing: boolean) {
		const challenge = createRunChallenge();
		if (isSpawnEditing) {
			challenge.runState = {
				...challenge.runState!,
				generatedTurnOrder: [{ kind: 'spawn' }],
				spawnEdit: {
					newCreatureIds: [],
					newNpcTypeIds: [],
					newTurnIds: [],
					lockedInitiativeTurnIds: [ariaTurnId, rookTurnId]
				}
			};
		}
		await saveChallengeToLibrary(challenge);
		render(challengePage);
		await screen.findByRole('checkbox', { name: 'Is hidden Aria' });
	}

	function ariaTurnCard(): HTMLElement {
		const list = screen.getByRole('list', { name: 'Generated turn order' });
		const item = within(list)
			.getAllByRole('listitem')
			.find((candidate) =>
				candidate.querySelector('.turn-order-creature-name')?.textContent?.startsWith('Aria')
			);
		return item!;
	}

	it('shows a Setup change as hidden and muted in the turn order list', async () => {
		await openRunningChallenge(true);

		await fireEvent.click(screen.getByRole('checkbox', { name: 'Is hidden Aria' }));
		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		await screen.findByRole('heading', { level: 1, name: 'Turn order' });
		await screen.findByRole('list', { name: 'Generated turn order' });
		await waitFor(() => expect(ariaTurnCard()).toBeTruthy());

		const card = ariaTurnCard();
		expect(
			(
				within(card).getByRole('checkbox', {
					name: 'Hidden from viewers: Aria'
				}) as HTMLInputElement
			).checked
		).toBe(true);
		expect(card.querySelector('.turn-order-card-tone')?.classList.contains('is-hidden')).toBe(true);
	});

	it('shows a turn order list change in the Setup checkbox', async () => {
		await openRunningChallenge(false);
		await fireEvent.click(screen.getByRole('tab', { name: 'Run' }));
		await screen.findByRole('heading', { level: 1, name: 'Turn order' });

		await fireEvent.click(
			within(ariaTurnCard()).getByRole('checkbox', { name: 'Hidden from viewers: Aria' })
		);
		await fireEvent.click(screen.getByRole('tab', { name: 'Setup' }));

		expect(
			((await screen.findByRole('checkbox', { name: 'Is hidden Aria' })) as HTMLInputElement)
				.checked
		).toBe(true);
	});
});
