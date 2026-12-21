import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import turnOrderPage from './RunPanel.svelte';
import {
	loadChallengeLibrary,
	saveChallengeToLibrary,
	type Challenge,
	type StableId
} from '#lib/data';
import {
	loadLiveSessionCredential,
	saveLiveSessionCredential,
	type LiveSessionCredential
} from '#lib/common';
import { createSetupChallenge, expectPageError } from '#routes/challenges';
import { ariaTurnId, rookTurnId, createRunChallenge } from './run-test-support';

const { mockedPage, mockedGoto } = vi.hoisted(() => ({
	mockedPage: { params: {} as Record<string, string> },
	mockedGoto: vi.fn()
}));

vi.mock('$app/state', () => ({ page: mockedPage }));
vi.mock('$app/navigation', () => ({ goto: mockedGoto }));

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.clearAllMocks();
});

beforeEach(async () => {
	vi.stubGlobal('indexedDB', new IDBFactory());
	const challenge = createSetupChallenge();
	await saveChallengeToLibrary(challenge);
	mockedPage.params = { challengeId: challenge.id };
});

/** Matches a turn card's initiative element, whose label and value are separate child elements. */
function matchesInitiativeText(value: number) {
	return (content: string, element: Element | null) =>
		element?.classList.contains('turn-order-initiative') === true &&
		element.textContent === `Initiative: ${value}`;
}

describe('turn-order run route', () => {
	it('locks navigation and visibility on a finished running challenge', async () => {
		const challenge = createRunChallenge();
		challenge.isFinished = true;
		challenge.runState!.undoableRotations = 1;
		render(turnOrderPage, { sharedChallenge: challenge });

		for (const name of ['Previous turn', 'Next turn', 'End Challenge']) {
			expect((await screen.findByRole('button', { name })).matches(':disabled')).toBe(true);
		}
		expect(screen.queryByRole('checkbox', { name: 'Hidden from viewers: Aria' })).toBeNull();
		expect(challenge.runState?.generatedTurnOrder?.[0]).toEqual({
			kind: 'turn',
			turnId: ariaTurnId
		});
	});

	it('does not allow starting a finished challenge without a saved order', async () => {
		const challenge = createSetupChallenge();
		challenge.isFinished = true;
		render(turnOrderPage, { sharedChallenge: challenge });

		expect(
			(await screen.findByRole('button', { name: 'Start challenge' })).matches(':disabled')
		).toBe(true);
		expect(
			(await screen.findByRole('button', { name: 'End Challenge' })).matches(':disabled')
		).toBe(true);
		expect(challenge.runState).toBeUndefined();
	});

	it('keeps the DM display awake only during an active live session', async () => {
		const release = vi.fn().mockResolvedValue(undefined);
		const request = vi.fn().mockResolvedValue({ release });
		vi.spyOn(window, 'confirm').mockReturnValue(true);
		vi.stubGlobal('navigator', { wakeLock: { request } });
		vi.stubGlobal(
			'fetch',
			vi
				.fn<typeof fetch>()
				.mockResolvedValueOnce(
					Response.json(
						{
							session: { id: 'session-id', viewerCode: 'A234' },
							reconnectToken: 'secret-reconnect-token'
						},
						{ status: 201 }
					)
				)
				.mockResolvedValue(
					new Response(JSON.stringify({ session: { id: 'session-id', viewerCode: 'A234' } }), {
						status: 200
					})
				)
		);
		render(turnOrderPage, { sharedChallenge: createRunChallenge() });

		await fireEvent.click(await screen.findByRole('button', { name: 'Start live session' }));
		await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));
		await fireEvent.click(screen.getByRole('button', { name: 'End live session' }));
		await waitFor(() => expect(release).toHaveBeenCalledTimes(1));
	});

	it('keeps Next turn accessible and disabled by default while reserving a mobile sticky footer', async () => {
		render(turnOrderPage, { sharedChallenge: createSetupChallenge() });

		const nextTurn = await screen.findByRole('button', { name: 'Next turn' });
		expect(nextTurn.hasAttribute('disabled')).toBe(true);
		expect(
			nextTurn
				.closest('.action-control-group-item')
				?.parentElement?.classList.contains('next-turn-control')
		).toBe(true);

		const source = readFileSync('src/routes/challenges/[challengeId]/run/RunPanel.svelte', 'utf8');
		expect(source).toMatch(/\.next-turn-control\s*\{\s*display:\s*contents\s*;/);
		expect(source).toMatch(
			/@media\s*\(max-width:\s*759px\)[\s\S]*?\.next-turn-control\s*\{\s*display:\s*block\s*;/
		);
		expect(source).toMatch(/@media\s*\(max-width:\s*759px\)[\s\S]*?position:\s*fixed/);
		expect(source).toMatch(/env\(safe-area-inset-bottom,\s*0px\)/);
		expect(source).toMatch(/data-text-field-focused/);
		expect(source).toMatch(/--app-sticky-footer-height/);
	});

	it('renders title actions alongside the turn-order heading', async () => {
		const titleActions = createRawSnippet(() => ({
			render: () => '<button>Title action</button>'
		}));
		render(turnOrderPage, { sharedChallenge: createSetupChallenge(), titleActions });

		const heading = await screen.findByRole('heading', { level: 1, name: 'Turn order' });
		const action = screen.getByRole('button', { name: 'Title action' });
		expect(action.closest('.view-page-heading')).toBe(heading.closest('.view-page-heading'));
	});

	it('starts a live session and stores its reconnect credential separately', async () => {
		const challenge = createRunChallenge();
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(
				JSON.stringify({
					session: {
						id: 'session-id',
						viewerCode: 'A234',
						challenge
					},
					reconnectToken: 'secret-reconnect-token'
				}),
				{ status: 201 }
			)
		);
		vi.stubGlobal('fetch', fetchMock);
		render(turnOrderPage, { sharedChallenge: challenge });

		await fireEvent.click(await screen.findByRole('button', { name: 'Start live session' }));

		expect(await screen.findByText('A234')).toBeTruthy();
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/sessions',
			expect.objectContaining({ method: 'POST' })
		);
		await expect(loadLiveSessionCredential(challenge.id)).resolves.toEqual({
			challengeId: challenge.id,
			sessionId: 'session-id',
			reconnectToken: 'secret-reconnect-token'
		});
	});

	it('publishes the updated turn order after saving a turn change', async () => {
		const challenge = createRunChallenge();
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				Response.json(
					{
						session: { id: 'session-id', viewerCode: 'A234', challenge },
						reconnectToken: 'secret-reconnect-token'
					},
					{ status: 201 }
				)
			)
			.mockResolvedValueOnce(Response.json({ session: { id: 'session-id', viewerCode: 'A234' } }));
		vi.stubGlobal('fetch', fetchMock);
		render(turnOrderPage, { sharedChallenge: challenge });

		await fireEvent.click(await screen.findByRole('button', { name: 'Start live session' }));
		await screen.findByText('A234');
		await fireEvent.click(screen.getByRole('button', { name: 'Next turn' }));

		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
		expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/sessions/session-id');
		expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('PUT');
		const body = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as {
			challenge: Challenge;
		};
		expect(body.challenge.runState?.generatedTurnOrder?.[0]).toEqual({
			kind: 'turn',
			turnId: rookTurnId
		});
	});

	it('confirms session ending, then removes the server session and saved credential', async () => {
		const challenge = createRunChallenge();
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				Response.json(
					{
						session: { id: 'session-id', viewerCode: '23456789', challenge },
						reconnectToken: 'secret-reconnect-token'
					},
					{ status: 201 }
				)
			)
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', fetchMock);
		const confirmation = vi
			.spyOn(window, 'confirm')
			.mockReturnValueOnce(false)
			.mockReturnValueOnce(true);
		render(turnOrderPage, { sharedChallenge: challenge });

		const startButton = await screen.findByRole('button', { name: 'Start live session' });
		await waitFor(() => expect((startButton as HTMLButtonElement).disabled).toBe(false));
		await fireEvent.click(startButton);
		expect(await screen.findByText('23456789')).toBeTruthy();
		await fireEvent.click(screen.getByRole('button', { name: 'End live session' }));

		expect(confirmation).toHaveBeenCalledTimes(1);
		expect(screen.getByText('23456789')).toBeTruthy();
		expect(fetchMock).toHaveBeenCalledTimes(1);

		await fireEvent.click(screen.getByRole('button', { name: 'End live session' }));

		expect(confirmation).toHaveBeenCalledTimes(2);
		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
		await expect(loadLiveSessionCredential(challenge.id)).resolves.toBeUndefined();
		await screen.findByRole('button', { name: 'Start live session' });
		expect(screen.queryByText('23456789')).toBeNull();
		const deleteOptions = fetchMock.mock.calls[1]?.[1];
		expect(deleteOptions?.method).toBe('DELETE');
		expect(new Headers(deleteOptions?.headers).get('authorization')).toBe(
			'Bearer secret-reconnect-token'
		);
	});

	it('retains the live session and credential after a temporary end failure', async () => {
		const challenge = createRunChallenge();
		const credential: LiveSessionCredential = {
			challengeId: challenge.id,
			sessionId: 'session-id',
			reconnectToken: 'secret-reconnect-token'
		};
		await saveLiveSessionCredential(credential);
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				Response.json({ session: { id: 'session-id', viewerCode: 'ABCDEFGH', challenge } })
			)
			.mockResolvedValueOnce(Response.json({ message: 'Unavailable.' }, { status: 503 }));
		vi.stubGlobal('fetch', fetchMock);
		vi.spyOn(window, 'confirm').mockReturnValue(true);
		render(turnOrderPage, { sharedChallenge: challenge });

		expect(await screen.findByText('ABCDEFGH')).toBeTruthy();
		await fireEvent.click(screen.getByRole('button', { name: 'End live session' }));

		expect(await screen.findByRole('alert')).toBeTruthy();
		expect(screen.getByText('ABCDEFGH')).toBeTruthy();
		await expect(loadLiveSessionCredential(challenge.id)).resolves.toEqual(credential);
	});

	it('clears a saved credential when ending a session that could not be resumed', async () => {
		const challenge = createRunChallenge();
		const credential: LiveSessionCredential = {
			challengeId: challenge.id,
			sessionId: 'session-id',
			reconnectToken: 'secret-reconnect-token'
		};
		await saveLiveSessionCredential(credential);
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(Response.json({ message: 'Unavailable.' }, { status: 503 }))
			.mockResolvedValueOnce(
				Response.json({ message: 'The live session is no longer active.' }, { status: 404 })
			);
		vi.stubGlobal('fetch', fetchMock);
		vi.spyOn(window, 'confirm').mockReturnValue(true);
		render(turnOrderPage, { sharedChallenge: challenge });

		await screen.findByRole('button', { name: 'Retry session resume' });
		await fireEvent.click(screen.getByRole('button', { name: 'End live session' }));

		await screen.findByRole('button', { name: 'Start live session' });
		await expect(loadLiveSessionCredential(challenge.id)).resolves.toBeUndefined();
	});

	it('cleans up a new server session when its reconnect credential cannot be saved', async () => {
		const challenge = createRunChallenge();
		vi.stubGlobal('indexedDB', undefined);
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				Response.json(
					{
						session: { id: 'session-id', viewerCode: '23456789', challenge },
						reconnectToken: 'secret-reconnect-token'
					},
					{ status: 201 }
				)
			)
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', fetchMock);
		render(turnOrderPage, { sharedChallenge: challenge });

		await fireEvent.click(await screen.findByRole('button', { name: 'Start live session' }));

		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
		await screen.findByRole('alert');
		expect(screen.queryByText('23456789')).toBeNull();
		expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('DELETE');
		expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('authorization')).toBe(
			'Bearer secret-reconnect-token'
		);
	});

	it('keeps an unpersisted session available for ending when cleanup fails', async () => {
		const challenge = createRunChallenge();
		vi.stubGlobal('indexedDB', undefined);
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				Response.json(
					{
						session: { id: 'session-id', viewerCode: '23456789', challenge },
						reconnectToken: 'secret-reconnect-token'
					},
					{ status: 201 }
				)
			)
			.mockResolvedValueOnce(Response.json({ message: 'Unavailable.' }, { status: 503 }));
		vi.stubGlobal('fetch', fetchMock);
		render(turnOrderPage, { sharedChallenge: challenge });

		await fireEvent.click(await screen.findByRole('button', { name: 'Start live session' }));

		await screen.findByText('23456789');
		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
		expect(await screen.findByRole('alert')).toBeTruthy();
		await fireEvent.click(screen.getByRole('button', { name: 'Display error details' }));
		await waitFor(() => expect(screen.getByText(/The session could not be ended\./)).toBeTruthy());
		expect(screen.getByRole('button', { name: 'End live session' })).toBeTruthy();
	});

	it('shows the server message when the active-session limit is reached', async () => {
		const challenge = createRunChallenge();
		vi.stubGlobal(
			'fetch',
			vi
				.fn<typeof fetch>()
				.mockResolvedValue(
					Response.json(
						{ message: 'The server has reached its active session limit.' },
						{ status: 503 }
					)
				)
		);
		render(turnOrderPage, { sharedChallenge: challenge });

		await fireEvent.click(await screen.findByRole('button', { name: 'Start live session' }));

		expect(
			await screen.findByText(/The server has reached its active session limit\./)
		).toBeTruthy();
	});

	it('resumes a saved live session with its authorization header after reload', async () => {
		const challenge = createRunChallenge();
		const credential: LiveSessionCredential = {
			challengeId: challenge.id,
			sessionId: 'session-id',
			reconnectToken: 'secret-reconnect-token'
		};
		await saveLiveSessionCredential(credential);
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValue(
				new Response(
					JSON.stringify({ session: { id: 'session-id', viewerCode: 'A234', challenge } }),
					{ status: 200 }
				)
			);
		vi.stubGlobal('fetch', fetchMock);

		render(turnOrderPage, { sharedChallenge: challenge });

		expect(await screen.findByText('A234')).toBeTruthy();
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/sessions/session-id',
			expect.objectContaining({ method: 'PUT', body: JSON.stringify({ challenge }) })
		);
		const requestOptions = fetchMock.mock.calls[0]?.[1];
		const headers = new Headers(requestOptions?.headers);
		expect(headers.get('authorization')).toBe('Bearer secret-reconnect-token');
		expect(headers.get('content-type')).toBe('application/json');
	});

	it('regenerates the viewer code for the resumed session', async () => {
		const challenge = createRunChallenge();
		await saveLiveSessionCredential({
			challengeId: challenge.id,
			sessionId: 'session-id',
			reconnectToken: 'secret-reconnect-token'
		});
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				Response.json({
					session: { id: 'session-id', viewerCode: '23456789', challenge }
				})
			)
			.mockResolvedValueOnce(
				Response.json({ session: { id: 'session-id', viewerCode: 'ABCDEFGH' } })
			);
		vi.stubGlobal('fetch', fetchMock);
		render(turnOrderPage, { sharedChallenge: challenge });

		expect(await screen.findByText('23456789')).toBeTruthy();
		const sessionGroup = screen
			.getByRole('button', { name: 'Regenerate viewer code' })
			.closest('.action-control-group');
		expect(sessionGroup).not.toBeNull();
		expect(
			screen.getByRole('button', { name: 'End live session' }).closest('.action-control-group')
		).toBe(sessionGroup);
		await fireEvent.click(await screen.findByRole('button', { name: 'Regenerate viewer code' }));

		expect(await screen.findByText('ABCDEFGH')).toBeTruthy();
		expect(screen.queryByText('23456789')).toBeNull();
		expect(fetchMock).toHaveBeenLastCalledWith(
			'/api/sessions/session-id/viewer-code',
			expect.objectContaining({ method: 'POST' })
		);
	});

	it('keeps reconnect details after a temporary resume failure and retries', async () => {
		const challenge = createRunChallenge();
		await saveLiveSessionCredential({
			challengeId: challenge.id,
			sessionId: 'session-id',
			reconnectToken: 'secret-reconnect-token'
		});
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(Response.json({ message: 'Unavailable.' }, { status: 503 }))
			.mockResolvedValueOnce(
				Response.json({
					session: { id: 'session-id', viewerCode: 'A234', challenge }
				})
			);
		vi.stubGlobal('fetch', fetchMock);
		render(turnOrderPage, { sharedChallenge: challenge });

		await fireEvent.click(await screen.findByRole('button', { name: 'Retry session resume' }));

		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
		expect(await screen.findByText('A234')).toBeTruthy();
	});

	it('removes reconnect credentials when the server reports an ended session', async () => {
		const challenge = createRunChallenge();
		const credential: LiveSessionCredential = {
			challengeId: challenge.id,
			sessionId: 'session-id',
			reconnectToken: 'secret-reconnect-token'
		};
		await saveLiveSessionCredential(credential);
		vi.stubGlobal(
			'fetch',
			vi
				.fn<typeof fetch>()
				.mockResolvedValue(
					Response.json({ message: 'The live session is no longer active.' }, { status: 404 })
				)
		);

		render(turnOrderPage, { sharedChallenge: challenge });

		await waitFor(async () =>
			expect(await loadLiveSessionCredential(challenge.id)).toBeUndefined()
		);
		expect(await screen.findByRole('button', { name: 'Start live session' })).toBeTruthy();
	});

	it('restores a saved order without offering generation again', async () => {
		const challenge = createRunChallenge();
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);

		expect(await screen.findByRole('heading', { level: 1, name: 'Turn order' })).toBeTruthy();
		expect(await screen.findByText('Ashen Company')).toBeTruthy();
		expect(document.title).toBe('Turn order | Soulstone Initiative Tracker');
		const savedOrder = screen.getByRole('list', { name: 'Generated turn order' });
		expect(
			within(savedOrder)
				.getAllByRole('listitem')
				.map(
					(item) =>
						item.querySelector('.turn-order-creature-name')?.textContent ??
						item.querySelector('h2')?.textContent
				)
		).toEqual(['Aria', 'Rook', 'Spawn']);
		expect(screen.queryByRole('link', { name: 'Return to roll' })).toBeNull();
		expect(
			(screen.getByRole('button', { name: 'Start challenge' }) as HTMLButtonElement).disabled
		).toBe(true);
		expect(screen.queryByRole('button', { name: 'Recalculate' })).toBeNull();
		expect(mockedGoto).not.toHaveBeenCalled();
	});

	it('groups challenge details and controls before the turn cards', async () => {
		const challenge = createRunChallenge();
		render(turnOrderPage, { sharedChallenge: challenge });

		const controls = await screen.findByRole('region', {
			name: 'Challenge controls and status'
		});
		const turnCards = screen.getByRole('region', { name: 'Turn cards' });
		expect(within(controls).getByText('Ashen Company')).toBeTruthy();
		expect(within(controls).getByRole('button', { name: 'Next turn' })).toBeTruthy();
		const turnGroup = within(controls)
			.getByRole('button', { name: 'Next turn' })
			.closest('.action-control-group');
		expect(turnGroup).not.toBeNull();
		const generateButton = within(controls).getByRole('button', { name: 'Start challenge' });
		expect(generateButton.closest('.action-control-group')).toBe(turnGroup);
		expect(
			within(controls)
				.getByRole('button', { name: 'Edit Challenge' })
				.closest('.action-control-group')
		).toBe(turnGroup);
		expect(
			Array.from(turnGroup?.querySelectorAll('.action-control-group-item') ?? []).map((item) =>
				item.querySelector('button')?.textContent?.trim()
			)
		).toEqual(['Start challenge', 'Previous turn', 'Next turn', 'Edit Challenge', 'End Challenge']);
		expect(
			generateButton.closest('.action-control-group-item')?.getAttribute('data-sizing-labels')
		).toBe(JSON.stringify(['Start challenge']));
		expect(within(controls).queryByRole('button', { name: 'Recalculate' })).toBeNull();
		expect(within(turnCards).getByRole('list', { name: 'Generated turn order' })).toBeTruthy();
		expect(
			controls.compareDocumentPosition(turnCards) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('places the live session after the turn cards so the current turn comes first', async () => {
		render(turnOrderPage, { sharedChallenge: createRunChallenge() });

		const controls = await screen.findByRole('region', {
			name: 'Challenge controls and status'
		});
		const turnCards = screen.getByRole('region', { name: 'Turn cards' });
		const liveSession = screen.getByRole('region', { name: 'Live session' });
		expect(controls.contains(liveSession)).toBe(false);
		expect(
			turnCards.compareDocumentPosition(liveSession) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			within(liveSession).getByRole('heading', { level: 2, name: 'Live session' })
		).toBeTruthy();
	});

	it('advances to the next turn, counts spawns, and saves the rotated order', async () => {
		const challenge = createRunChallenge();
		const staticTurnId = '00000000-0000-4000-8000-000000000028' as StableId;
		challenge.creatures.push({
			id: '00000000-0000-4000-8000-000000000029' as StableId,
			kind: 'character',
			name: 'Mira',
			factionId: '00000000-0000-4000-8000-000000000002' as StableId,
			isHidden: false,
			turns: [{ id: staticTurnId, initiative: { kind: 'static', value: 3 } }]
		});
		challenge.runState!.initiativeResults[ariaTurnId] = 0;
		challenge.runState!.generatedTurnOrder!.splice(2, 0, {
			kind: 'turn',
			turnId: staticTurnId
		});
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		expect(await screen.findByText('Spawns: 0')).toBeTruthy();
		expect(screen.getByText(matchesInitiativeText(0))).toBeTruthy();
		expect(screen.getByText(matchesInitiativeText(12))).toBeTruthy();
		expect(screen.getByText(matchesInitiativeText(3))).toBeTruthy();
		const labels = () =>
			within(screen.getByRole('list', { name: 'Generated turn order' }))
				.getAllByRole('listitem')
				.map(
					(item) =>
						item.querySelector('.turn-order-creature-name')?.textContent ??
						item.querySelector('h2')?.textContent
				);

		const next = () => screen.getByRole('button', { name: 'Next turn' }) as HTMLButtonElement;

		await fireEvent.click(next());
		await waitFor(() => expect(labels()).toEqual(['Rook', 'Mira', 'Spawn', 'Aria']));
		const rotatedOrder = screen.getByRole('list', { name: 'Generated turn order' });
		expect(within(rotatedOrder).getByText(matchesInitiativeText(12))).toBeTruthy();
		expect(within(rotatedOrder).getByText(matchesInitiativeText(3))).toBeTruthy();
		expect(within(rotatedOrder).getByText(matchesInitiativeText(0))).toBeTruthy();
		await waitFor(() => expect(next().disabled).toBe(false));
		await fireEvent.click(next());
		await waitFor(() => expect(labels()).toEqual(['Mira', 'Spawn', 'Aria', 'Rook']));
		expect(screen.getByText('Spawns: 0')).toBeTruthy();
		await waitFor(() => expect(next().disabled).toBe(false));
		await fireEvent.click(next());
		await waitFor(() => expect(labels()).toEqual(['Spawn', 'Aria', 'Rook', 'Mira']));
		await waitFor(() => expect(next().disabled).toBe(false));
		await fireEvent.click(next());

		await waitFor(async () => {
			const saved = (await loadChallengeLibrary()).challenges[0];
			expect(saved?.runState?.spawnCount).toBe(1);
			expect(saved?.runState?.generatedTurnOrder).toEqual([
				{ kind: 'turn', turnId: ariaTurnId },
				{ kind: 'turn', turnId: rookTurnId },
				{ kind: 'turn', turnId: staticTurnId },
				{ kind: 'spawn' }
			]);
		});
		expect(screen.getByText('Spawns: 1')).toBeTruthy();
	});

	it('disables the next-turn button until an order exists', async () => {
		const challenge = createRunChallenge();
		delete challenge.runState?.generatedTurnOrder;
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		await screen.findByRole('button', { name: 'Start challenge' });
		expect((screen.getByRole('button', { name: 'Next turn' }) as HTMLButtonElement).disabled).toBe(
			true
		);
	});

	it('skips hidden turns while keeping them visible and stopping at Spawn', async () => {
		const challenge = createRunChallenge();
		challenge.creatures[1]!.isHidden = true;
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		const next = () => screen.getByRole('button', { name: 'Next turn' }) as HTMLButtonElement;
		const labels = () =>
			within(screen.getByRole('list', { name: 'Generated turn order' }))
				.getAllByRole('listitem')
				.map(
					(item) =>
						item.querySelector('.turn-order-creature-name')?.textContent ??
						item.querySelector('h2')?.textContent
				);

		expect(await screen.findByText('Spawns: 0')).toBeTruthy();
		await fireEvent.click(next());
		await waitFor(() => expect(labels()).toEqual(['Spawn', 'Aria', 'Rook']));
		expect(screen.getByText('Spawns: 0')).toBeTruthy();
		const order = screen.getByRole('list', { name: 'Generated turn order' });
		const hiddenRook = within(order)
			.getAllByRole('listitem')
			.find((item) => item.querySelector('.turn-order-creature-name')?.textContent === 'Rook');
		expect(hiddenRook?.textContent).toContain('Hidden');

		await waitFor(() => expect(next().disabled).toBe(false));
		await fireEvent.click(next());
		await waitFor(() => expect(labels()).toEqual(['Aria', 'Rook', 'Spawn']));
		await waitFor(() => expect(screen.getByText('Spawns: 1')).toBeTruthy());
	});

	it('shows a loading state while the challenge library is being read', () => {
		render(turnOrderPage);

		expect(screen.getByText('Loading challenge…')).toBeTruthy();
	});

	it('generates and saves an order when no saved order exists', async () => {
		const challenge = createRunChallenge();
		delete challenge.runState?.generatedTurnOrder;
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));

		await waitFor(async () => {
			const saved = (await loadChallengeLibrary()).challenges[0];
			expect(saved?.runState?.generatedTurnOrder).toEqual([
				{ kind: 'turn', turnId: rookTurnId },
				{ kind: 'turn', turnId: ariaTurnId },
				{ kind: 'spawn' }
			]);
			expect(saved?.runState?.initiativeResults).toEqual(challenge.runState?.initiativeResults);
		});
		expect(
			(screen.getByRole('button', { name: 'Start challenge' }) as HTMLButtonElement).disabled
		).toBe(true);
		expect(screen.queryByRole('button', { name: 'Recalculate' })).toBeNull();

		cleanup();
		render(turnOrderPage);
		expect(await screen.findByRole('list', { name: 'Generated turn order' })).toBeTruthy();
		expect(
			(screen.getByRole('button', { name: 'Start challenge' }) as HTMLButtonElement).disabled
		).toBe(true);
	});

	it('shows a non-blocking warning when placement values are clamped', async () => {
		const challenge = createRunChallenge();
		delete challenge.runState?.generatedTurnOrder;
		challenge.creatures[0]!.turns[0]!.initiative = {
			kind: 'fixed-position',
			from: 'top',
			position: 99
		};
		challenge.runState = { initiativeResults: { [rookTurnId]: 7 } };
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));

		expect(
			await screen.findByText('Some placement values exceed the available order and were clamped.')
		).toBeTruthy();
		expect(
			(screen.getByRole('button', { name: 'Start challenge' }) as HTMLButtonElement).disabled
		).toBe(true);
		expect(screen.getByRole('list', { name: 'Turns with clamped placement' })).toBeTruthy();
	});

	it('lists missing results and preserves the saved order without navigating away', async () => {
		const challenge = createRunChallenge();
		delete challenge.runState?.initiativeResults[ariaTurnId];
		delete challenge.runState?.generatedTurnOrder;
		await saveChallengeToLibrary(challenge);
		const onMissingInitiativeChange = vi.fn();
		const onValidationCountChange = vi.fn();

		render(turnOrderPage, {
			props: { sharedChallenge: challenge, onMissingInitiativeChange, onValidationCountChange }
		});
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));
		expect(onMissingInitiativeChange).toHaveBeenLastCalledWith([ariaTurnId]);
		await waitFor(() => expect(onValidationCountChange).toHaveBeenLastCalledWith(0));

		const missingTurns = await screen.findByRole('list', {
			name: 'Turns missing initiative results'
		});
		expectPageError('Turn order cannot be generated until every rolling turn has a result.');
		expect(within(missingTurns).getByText('Aria')).toBeTruthy();
		expect(mockedGoto).not.toHaveBeenCalled();
		expect(
			(await loadChallengeLibrary()).challenges[0]?.runState?.generatedTurnOrder
		).toBeUndefined();
	});

	it('explains that unknown saved turns are omitted', async () => {
		const challenge = createRunChallenge();
		challenge.runState!.generatedTurnOrder!.unshift({
			kind: 'turn',
			turnId: '00000000-0000-4000-8000-000000000099' as StableId
		});

		render(turnOrderPage, { props: { sharedChallenge: challenge } });

		expect(
			await screen.findByText(
				'Some saved turns are no longer in this challenge and are omitted from the turn order.'
			)
		).toBeTruthy();
		expect(
			(screen.getByRole('button', { name: 'Start challenge' }) as HTMLButtonElement).disabled
		).toBe(true);
	});

	it('blocks generation while same-faction turns are tied', async () => {
		const challenge = createRunChallenge();
		challenge.runState = { initiativeResults: { [ariaTurnId]: 9, [rookTurnId]: 9 } };
		await saveChallengeToLibrary(challenge);
		const onValidationCountChange = vi.fn();

		render(turnOrderPage, { props: { sharedChallenge: challenge, onValidationCountChange } });
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));
		await waitFor(() => expect(onValidationCountChange).toHaveBeenLastCalledWith(1));

		expectPageError(
			'Turn order cannot be generated until tied turns in the same faction are ordered on the Roll tab.'
		);
		const ties = screen.getByRole('list', { name: 'Unresolved initiative ties' });
		expect(within(ties).getByText('Aria, Rook')).toBeTruthy();
		expect(
			(await loadChallengeLibrary()).challenges[0]?.runState?.generatedTurnOrder
		).toBeUndefined();
	});

	it('generates from saved tie decisions and keeps only decisions for current ties', async () => {
		const challenge = createRunChallenge();
		const staleId = '00000000-0000-4000-8000-000000000099' as StableId;
		challenge.creatures[1]!.turns.push({
			id: staleId,
			initiative: { kind: 'static', value: 1 }
		});
		challenge.runState = {
			initiativeResults: { [ariaTurnId]: 9, [rookTurnId]: 9 },
			tieDecisions: [
				[rookTurnId, ariaTurnId],
				[ariaTurnId, staleId]
			]
		};
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));

		await waitFor(async () => {
			const saved = (await loadChallengeLibrary()).challenges[0];
			expect(saved?.runState?.generatedTurnOrder).toEqual([
				{ kind: 'turn', turnId: rookTurnId },
				{ kind: 'turn', turnId: ariaTurnId },
				{ kind: 'turn', turnId: staleId },
				{ kind: 'spawn' }
			]);
			expect(saved?.runState?.tieDecisions).toEqual([[rookTurnId, ariaTurnId]]);
		});
	});

	it('lists turns with unresolved placement rules', async () => {
		const challenge = createRunChallenge();
		challenge.runState = { initiativeResults: {} };
		challenge.creatures[0]!.turns[0]!.initiative = {
			kind: 'relative-position',
			relation: 'before',
			targetTurnId: rookTurnId
		};
		challenge.creatures[1]!.turns[0]!.initiative = {
			kind: 'relative-position',
			relation: 'before',
			targetTurnId: ariaTurnId
		};
		await saveChallengeToLibrary(challenge);
		const onValidationCountChange = vi.fn();

		render(turnOrderPage, { props: { sharedChallenge: challenge, onValidationCountChange } });
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));

		const invalidTurns = await screen.findByRole('list', { name: 'Turns with invalid placement' });
		await waitFor(() => expect(onValidationCountChange).toHaveBeenLastCalledWith(2));
		expectPageError('Turn placement could not be resolved.');
		expect(within(invalidTurns).getByText('Aria')).toBeTruthy();
		expect(within(invalidTurns).getByText('Rook')).toBeTruthy();
	});

	it.each([
		{ kind: 'unknown', message: 'The challenge was not found.' },
		{ kind: 'unreadable', message: 'The challenge could not be loaded.' }
	] as const)('shows recovery when the challenge is $kind', async ({ kind, message }) => {
		if (kind === 'unknown') {
			mockedPage.params = { challengeId: '00000000-0000-4000-8000-000000000099' };
		} else {
			vi.stubGlobal('indexedDB', undefined);
		}

		render(turnOrderPage);

		await screen.findByRole('alert');
		expectPageError(message);
		expect(screen.getByRole('link', { name: 'Return to challenges' }).getAttribute('href')).toBe(
			'/challenges'
		);
	});

	it('shows a save error when generating cannot be persisted', async () => {
		const challenge = createRunChallenge();
		delete challenge.runState?.generatedTurnOrder;
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		const generateButton = await screen.findByRole('button', { name: 'Start challenge' });
		vi.stubGlobal('indexedDB', undefined);
		await fireEvent.click(generateButton);

		await screen.findByRole('alert');
		expectPageError('Changes could not be saved.');
		expect(screen.getByRole('button', { name: 'Start challenge' })).toBeTruthy();
		expect(mockedGoto).not.toHaveBeenCalled();
	});
});

describe('turn-order run route', () => {
	const ariaTurnId = '00000000-0000-4000-8000-000000000023' as StableId;
	const rookTurnId = '00000000-0000-4000-8000-000000000024' as StableId;
	const ariaSecondTurnId = '00000000-0000-4000-8000-000000000027' as StableId;

	function createRunChallenge(): Challenge {
		const challenge = createSetupChallenge();
		challenge.name = 'Ashen Company';
		challenge.creatures = [
			{
				id: '00000000-0000-4000-8000-000000000025' as StableId,
				kind: 'character',
				name: 'Aria',
				factionId: '00000000-0000-4000-8000-000000000002' as StableId,
				isHidden: false,
				turns: [{ id: ariaTurnId, initiative: { kind: 'roll', mode: 'manual' } }]
			},
			{
				id: '00000000-0000-4000-8000-000000000026' as StableId,
				kind: 'character',
				name: 'Rook',
				factionId: '00000000-0000-4000-8000-000000000002' as StableId,
				isHidden: false,
				turns: [{ id: rookTurnId, initiative: { kind: 'roll', mode: 'manual' } }]
			}
		];
		challenge.runState = {
			initiativeResults: { [ariaTurnId]: 6, [rookTurnId]: 12 },
			generatedTurnOrder: [
				{ kind: 'turn', turnId: ariaTurnId },
				{ kind: 'turn', turnId: rookTurnId },
				{ kind: 'spawn' }
			]
		};
		return challenge;
	}

	it('renders the saved order as faction-colored cards without position indices', async () => {
		const challenge = createRunChallenge();
		challenge.creatures[1]!.factionId = '00000000-0000-4000-8000-000000000003' as StableId;
		challenge.runState!.generatedTurnOrder = [
			{ kind: 'turn', turnId: rookTurnId },
			{ kind: 'turn', turnId: ariaTurnId },
			{ kind: 'spawn' }
		];
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);

		const savedOrder = await screen.findByRole('list', { name: 'Generated turn order' });
		const items = within(savedOrder).getAllByRole('listitem');
		expect(items.map((item) => item.querySelector('h2')?.textContent)).toEqual([
			'Enemies',
			'Players',
			undefined
		]);
		expect(
			items.slice(0, 2).map((item) => item.querySelector('.turn-order-creature-name')?.textContent)
		).toEqual(['Rook', 'Aria']);
		expect(items.every((item) => item.querySelector('.turn-order-position') === null)).toBe(true);
		expect(items[0]?.textContent).toContain('Initiative: 12');
		expect(items[1]?.textContent).toContain('Initiative: 6');
		expect(items[2]?.textContent).not.toContain('Initiative:');
		expect(
			items.map((item) =>
				item
					.querySelector<HTMLElement>('.turn-order-card-tone .card')
					?.style.getPropertyValue('--card-accent-color')
			)
		).toEqual(['light-dark(#500c0c, #fc3900)', 'light-dark(#1d34f2, #cee6ff)', undefined]);
	});

	it('hides and restores all turns for a creature without changing the saved order or results', async () => {
		const challenge = createRunChallenge();
		challenge.creatures[0]!.turns.push({
			id: ariaSecondTurnId,
			initiative: { kind: 'roll', mode: 'manual' }
		});
		challenge.runState!.initiativeResults[ariaSecondTurnId] = 8;
		challenge.runState!.generatedTurnOrder = [
			{ kind: 'turn', turnId: ariaTurnId },
			{ kind: 'turn', turnId: rookTurnId },
			{ kind: 'turn', turnId: ariaSecondTurnId },
			{ kind: 'spawn' }
		];
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);

		const visibilityControls = (await screen.findAllByRole('checkbox', {
			name: 'Hidden from viewers: Aria'
		})) as HTMLInputElement[];
		expect(visibilityControls).toHaveLength(2);
		expect(visibilityControls[0]?.checked).toBe(false);
		const initialOrder = screen.getByRole('list', { name: 'Generated turn order' });
		const initialItems = within(initialOrder).getAllByRole('listitem');
		const initialAriaItems = initialItems.filter((item) =>
			item.querySelector('.turn-order-creature-name')?.textContent?.startsWith('Aria')
		);
		expect(initialAriaItems).toHaveLength(2);
		for (const item of initialAriaItems) {
			expect(
				(
					within(item).getByRole('checkbox', {
						name: 'Hidden from viewers: Aria'
					}) as HTMLInputElement
				).checked
			).toBe(false);
		}
		await fireEvent.click(visibilityControls[0]!);

		await waitFor(async () => {
			const saved = (await loadChallengeLibrary()).challenges[0];
			expect(saved?.creatures[0]?.isHidden).toBe(true);
			expect(saved?.runState?.generatedTurnOrder).toEqual(challenge.runState?.generatedTurnOrder);
			expect(saved?.runState?.initiativeResults).toEqual(challenge.runState?.initiativeResults);
		});

		const savedOrder = screen.getByRole('list', { name: 'Generated turn order' });
		const items = within(savedOrder).getAllByRole('listitem');
		expect(
			items.slice(0, 3).map((item) => item.querySelector('.turn-order-creature-name')?.textContent)
		).toEqual(['Aria - Turn 1', 'Rook', 'Aria - Turn 2']);
		expect(
			within(items[3]!).getByText('Spawn', { selector: '.turn-order-creature-name' })
		).toBeTruthy();
		const ariaItems = items.filter((item) =>
			item.querySelector('.turn-order-creature-name')?.textContent?.startsWith('Aria')
		);
		expect(ariaItems).toHaveLength(2);
		for (const item of ariaItems) {
			expect(item.textContent).toContain('Hidden');
			expect(within(item).getByText('Hidden', { selector: 'span' })).toBeTruthy();
			expect(item.querySelector('.turn-order-hidden')).toBeNull();
			expect(item.querySelector('.turn-order-card-tone')?.classList.contains('is-hidden')).toBe(
				true
			);
			expect(
				(
					within(item).getByRole('checkbox', {
						name: 'Hidden from viewers: Aria'
					}) as HTMLInputElement
				).checked
			).toBe(true);
		}
		expect(items[1]?.querySelector('.turn-order-hidden')).toBeNull();
		expect(items[1]?.querySelector('.turn-order-card-tone')?.classList.contains('is-hidden')).toBe(
			false
		);

		cleanup();
		render(turnOrderPage);
		const restoredVisibilityControls = (await screen.findAllByRole('checkbox', {
			name: 'Hidden from viewers: Aria'
		})) as HTMLInputElement[];
		expect(restoredVisibilityControls).toHaveLength(2);
		expect(restoredVisibilityControls.every((control) => control.checked)).toBe(true);

		await fireEvent.click(restoredVisibilityControls[0]!);
		await waitFor(async () => {
			const saved = (await loadChallengeLibrary()).challenges[0];
			expect(saved?.creatures[0]?.isHidden).toBe(false);
		});
		const visibleOrder = screen.getByRole('list', { name: 'Generated turn order' });
		expect(visibleOrder.querySelector('.turn-order-hidden')).toBeNull();
		for (const item of within(visibleOrder).getAllByRole('listitem')) {
			const checkbox = within(item).queryByRole('checkbox', {
				name: 'Hidden from viewers: Aria'
			}) as HTMLInputElement | null;
			if (checkbox) expect(checkbox.checked).toBe(false);
		}
	});

	it('restores a saved order without offering generation again', async () => {
		const challenge = createRunChallenge();
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);

		expect(await screen.findByRole('heading', { level: 1, name: 'Turn order' })).toBeTruthy();
		expect(await screen.findByText('Ashen Company')).toBeTruthy();
		expect(document.title).toBe('Turn order | Soulstone Initiative Tracker');
		const savedOrder = screen.getByRole('list', { name: 'Generated turn order' });
		expect(
			within(savedOrder)
				.getAllByRole('listitem')
				.map(
					(item) =>
						item.querySelector('.turn-order-creature-name')?.textContent ??
						item.querySelector('h2')?.textContent
				)
		).toEqual(['Aria', 'Rook', 'Spawn']);
		expect(screen.queryByRole('link', { name: 'Return to roll' })).toBeNull();
		expect(
			(screen.getByRole('button', { name: 'Start challenge' }) as HTMLButtonElement).disabled
		).toBe(true);
		expect(screen.queryByRole('button', { name: 'Recalculate' })).toBeNull();
		expect(mockedGoto).not.toHaveBeenCalled();
	});

	it('shows a loading state while the challenge library is being read', () => {
		render(turnOrderPage);

		expect(screen.getByText('Loading challenge…')).toBeTruthy();
	});

	it('generates and saves an order when no saved order exists', async () => {
		const challenge = createRunChallenge();
		delete challenge.runState?.generatedTurnOrder;
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));

		await waitFor(async () => {
			const saved = (await loadChallengeLibrary()).challenges[0];
			expect(saved?.runState?.generatedTurnOrder).toEqual([
				{ kind: 'turn', turnId: rookTurnId },
				{ kind: 'turn', turnId: ariaTurnId },
				{ kind: 'spawn' }
			]);
			expect(saved?.runState?.initiativeResults).toEqual(challenge.runState?.initiativeResults);
		});
		expect(
			(screen.getByRole('button', { name: 'Start challenge' }) as HTMLButtonElement).disabled
		).toBe(true);
		expect(screen.queryByRole('button', { name: 'Recalculate' })).toBeNull();
	});

	it('lists missing results and preserves the saved order without navigating away', async () => {
		const challenge = createRunChallenge();
		delete challenge.runState?.initiativeResults[ariaTurnId];
		delete challenge.runState?.generatedTurnOrder;
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));

		const missingTurns = await screen.findByRole('list', {
			name: 'Turns missing initiative results'
		});
		expectPageError('Turn order cannot be generated until every rolling turn has a result.');
		expect(within(missingTurns).getByText('Aria')).toBeTruthy();
		expect(mockedGoto).not.toHaveBeenCalled();
		expect(
			(await loadChallengeLibrary()).challenges[0]?.runState?.generatedTurnOrder
		).toBeUndefined();
	});

	it('lists turns with unresolved placement rules', async () => {
		const challenge = createRunChallenge();
		challenge.runState = { initiativeResults: {} };
		challenge.creatures[0]!.turns[0]!.initiative = {
			kind: 'relative-position',
			relation: 'before',
			targetTurnId: rookTurnId
		};
		challenge.creatures[1]!.turns[0]!.initiative = {
			kind: 'relative-position',
			relation: 'before',
			targetTurnId: ariaTurnId
		};
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		await fireEvent.click(await screen.findByRole('button', { name: 'Start challenge' }));

		const invalidTurns = await screen.findByRole('list', { name: 'Turns with invalid placement' });
		expectPageError('Turn placement could not be resolved.');
		expect(within(invalidTurns).getByText('Aria')).toBeTruthy();
		expect(within(invalidTurns).getByText('Rook')).toBeTruthy();
	});

	it.each([
		{ kind: 'unknown', message: 'The challenge was not found.' },
		{ kind: 'unreadable', message: 'The challenge could not be loaded.' }
	] as const)('shows recovery when the challenge is $kind', async ({ kind, message }) => {
		if (kind === 'unknown') {
			mockedPage.params = { challengeId: '00000000-0000-4000-8000-000000000099' };
		} else {
			vi.stubGlobal('indexedDB', undefined);
		}

		render(turnOrderPage);

		await screen.findByRole('alert');
		expectPageError(message);
		expect(screen.getByRole('link', { name: 'Return to challenges' }).getAttribute('href')).toBe(
			'/challenges'
		);
	});

	it('shows a save error when generating cannot be persisted', async () => {
		const challenge = createRunChallenge();
		delete challenge.runState?.generatedTurnOrder;
		await saveChallengeToLibrary(challenge);

		render(turnOrderPage);
		const generateButton = await screen.findByRole('button', { name: 'Start challenge' });
		vi.stubGlobal('indexedDB', undefined);
		await fireEvent.click(generateButton);

		await screen.findByRole('alert');
		expectPageError('Changes could not be saved.');
		expect(mockedGoto).not.toHaveBeenCalled();
	});
});

describe('Spawn editing transitions', () => {
	const spawnOnly = () => [{ kind: 'spawn' as const }];

	async function seedSpawnChallenge(): Promise<void> {
		const challenge = createRunChallenge();
		challenge.runState!.generatedTurnOrder = [
			{ kind: 'spawn' },
			{ kind: 'turn', turnId: ariaTurnId },
			{ kind: 'turn', turnId: rookTurnId }
		];
		challenge.runState!.spawnCount = 2;
		await saveChallengeToLibrary(challenge);
		mockedPage.params = { challengeId: challenge.id };
	}

	const savedRunState = async () => (await loadChallengeLibrary()).challenges[0]?.runState;
	const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

	async function startEditing(onTabChange = vi.fn()): Promise<void> {
		render(turnOrderPage, { onTabChange });
		await fireEvent.click(await screen.findByRole('button', { name: 'Edit Challenge' }));
		await waitFor(() => expect(onTabChange).toHaveBeenCalledWith('setup'));
	}

	it('disables Edit Challenge unless Spawn is current', async () => {
		const challenge = createRunChallenge();
		await saveChallengeToLibrary(challenge);
		mockedPage.params = { challengeId: challenge.id };
		render(turnOrderPage);

		await screen.findByRole('button', { name: 'Edit Challenge' });
		expect(button('Edit Challenge').disabled).toBe(true);
		expect(button('Next turn').disabled).toBe(false);
	});

	it('saves entry state before opening Setup and offers no manual calculation', async () => {
		await seedSpawnChallenge();
		const onTabChange = vi.fn(async () => {
			expect((await savedRunState())?.spawnEdit).toBeDefined();
		});
		await startEditing(onTabChange);

		expect(await savedRunState()).toMatchObject({
			generatedTurnOrder: spawnOnly(),
			spawnCount: 2,
			initiativeResults: { [ariaTurnId]: 6, [rookTurnId]: 12 },
			spawnEdit: {
				newCreatureIds: [],
				newNpcTypeIds: [],
				newTurnIds: [],
				lockedInitiativeTurnIds: [ariaTurnId, rookTurnId]
			}
		});
		expect(button('Next turn').disabled).toBe(false);
		expect(button('Edit Challenge').disabled).toBe(true);
		expect(button('Start challenge').disabled).toBe(true);
		expect(screen.queryByRole('button', { name: 'Calculate Turn Order' })).toBeNull();
	});

	it('stays on Run and keeps the prior state when entry cannot be saved', async () => {
		await seedSpawnChallenge();
		const onTabChange = vi.fn();
		render(turnOrderPage, { onTabChange });
		const edit = await screen.findByRole('button', { name: 'Edit Challenge' });
		vi.stubGlobal('indexedDB', undefined);
		await fireEvent.click(edit);

		await screen.findByRole('alert');
		expect(onTabChange).not.toHaveBeenCalled();
		expect(button('Next turn').disabled).toBe(false);
		expect(screen.queryByRole('button', { name: 'Calculate Turn Order' })).toBeNull();
	});

	it('reports missing results, disables Next turn, and keeps editing active', async () => {
		await seedSpawnChallenge();
		const challenge = (await loadChallengeLibrary()).challenges[0]!;
		delete challenge.runState!.initiativeResults[ariaTurnId];
		await saveChallengeToLibrary(challenge);
		await startEditing();

		expect(
			await screen.findByRole('list', { name: 'Turns missing initiative results' })
		).toBeTruthy();
		expect(button('Next turn').disabled).toBe(true);
		const runState = await savedRunState();
		expect(runState?.spawnEdit).toBeDefined();
		expect(runState?.generatedTurnOrder).toEqual(spawnOnly());
	});

	it('finishes editing with Next turn, completing Spawn once with Spawn current first', async () => {
		await seedSpawnChallenge();
		await startEditing();

		await fireEvent.click(button('Next turn'));

		await waitFor(async () => expect((await savedRunState())?.spawnEdit).toBeUndefined());
		expect(await savedRunState()).toMatchObject({
			spawnCount: 3,
			initiativeResults: { [ariaTurnId]: 6, [rookTurnId]: 12 },
			generatedTurnOrder: [
				{ kind: 'turn', turnId: rookTurnId },
				{ kind: 'turn', turnId: ariaTurnId },
				{ kind: 'spawn' }
			]
		});
		expect(button('Edit Challenge').disabled).toBe(true);
	});

	it('keeps editing when Next turn cannot be saved', async () => {
		await seedSpawnChallenge();
		await startEditing();
		vi.stubGlobal('indexedDB', undefined);
		await fireEvent.click(button('Next turn'));

		await screen.findByRole('alert');
		expect(button('Next turn').disabled).toBe(false);
		expect(button('Start challenge').disabled).toBe(true);
		expect(screen.queryByRole('button', { name: 'Calculate Turn Order' })).toBeNull();
	});
});

describe('Previous turn', () => {
	const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
	const savedRunState = async () => (await loadChallengeLibrary()).challenges[0]?.runState;
	const labels = () =>
		within(screen.getByRole('list', { name: 'Generated turn order' }))
			.getAllByRole('listitem')
			.map(
				(item) =>
					item.querySelector('.turn-order-creature-name')?.textContent ??
					item.querySelector('h2')?.textContent
			);

	async function openChallenge(challenge = createRunChallenge()): Promise<Challenge> {
		await saveChallengeToLibrary(challenge);
		mockedPage.params = { challengeId: challenge.id };
		render(turnOrderPage);
		await screen.findByRole('button', { name: 'Previous turn' });
		return challenge;
	}

	async function pressNextTurn(): Promise<void> {
		await waitFor(() => expect(button('Next turn').disabled).toBe(false));
		await fireEvent.click(button('Next turn'));
	}

	it('is rendered next to Next turn and disabled before any Next turn', async () => {
		await openChallenge();

		expect(button('Previous turn').disabled).toBe(true);
		expect(button('Previous turn').closest('.action-control-group')).toBe(
			button('Next turn').closest('.action-control-group')
		);
	});

	it('enables after Next turn and restores the previous turn, saving each step', async () => {
		await openChallenge();

		await pressNextTurn();
		await waitFor(() => expect(labels()).toEqual(['Rook', 'Spawn', 'Aria']));
		await waitFor(() => expect(button('Previous turn').disabled).toBe(false));
		expect((await savedRunState())?.undoableRotations).toBe(1);

		await fireEvent.click(button('Previous turn'));

		await waitFor(() => expect(labels()).toEqual(['Aria', 'Rook', 'Spawn']));
		await waitFor(async () => {
			const runState = await savedRunState();
			expect(runState?.generatedTurnOrder).toEqual([
				{ kind: 'turn', turnId: ariaTurnId },
				{ kind: 'turn', turnId: rookTurnId },
				{ kind: 'spawn' }
			]);
			expect(runState).not.toHaveProperty('undoableRotations');
		});
		expect(button('Previous turn').disabled).toBe(true);
	});

	it('steps back over several turns and stops at the starting turn', async () => {
		await openChallenge();

		await pressNextTurn();
		await waitFor(() => expect(labels()).toEqual(['Rook', 'Spawn', 'Aria']));
		await pressNextTurn();
		await waitFor(() => expect(labels()).toEqual(['Spawn', 'Aria', 'Rook']));

		await waitFor(() => expect(button('Previous turn').disabled).toBe(false));
		await fireEvent.click(button('Previous turn'));
		await waitFor(() => expect(labels()).toEqual(['Rook', 'Spawn', 'Aria']));
		await waitFor(() => expect(button('Previous turn').disabled).toBe(false));
		await fireEvent.click(button('Previous turn'));
		await waitFor(() => expect(labels()).toEqual(['Aria', 'Rook', 'Spawn']));
		expect(button('Previous turn').disabled).toBe(true);
	});

	it('takes a completed Spawn back and stops on it', async () => {
		const challenge = createRunChallenge();
		challenge.runState!.generatedTurnOrder = [
			{ kind: 'spawn' },
			{ kind: 'turn', turnId: ariaTurnId },
			{ kind: 'turn', turnId: rookTurnId }
		];
		challenge.runState!.spawnCount = 2;
		await openChallenge(challenge);

		await pressNextTurn();
		await screen.findByText('Spawns: 3');
		await waitFor(() => expect(button('Previous turn').disabled).toBe(false));
		await fireEvent.click(button('Previous turn'));

		await screen.findByText('Spawns: 2');
		await waitFor(() => expect(labels()).toEqual(['Spawn', 'Aria', 'Rook']));
		expect(button('Previous turn').disabled).toBe(true);
	});

	it('skips hidden turns like Next turn does', async () => {
		const challenge = createRunChallenge();
		challenge.creatures[1]!.isHidden = true;
		await openChallenge(challenge);

		await pressNextTurn();
		await waitFor(() => expect(labels()).toEqual(['Spawn', 'Aria', 'Rook']));
		await waitFor(() => expect(button('Previous turn').disabled).toBe(false));
		await fireEvent.click(button('Previous turn'));

		await waitFor(() => expect(labels()).toEqual(['Aria', 'Rook', 'Spawn']));
	});

	it('is disabled while Spawn editing and the editing start clears its history', async () => {
		const challenge = createRunChallenge();
		challenge.runState!.generatedTurnOrder = [
			{ kind: 'spawn' },
			{ kind: 'turn', turnId: ariaTurnId },
			{ kind: 'turn', turnId: rookTurnId }
		];
		challenge.runState!.undoableRotations = 2;
		await saveChallengeToLibrary(challenge);
		mockedPage.params = { challengeId: challenge.id };
		const onTabChange = vi.fn();
		render(turnOrderPage, { onTabChange });
		await waitFor(() => expect(button('Previous turn').disabled).toBe(false));

		await fireEvent.click(button('Edit Challenge'));

		await waitFor(() => expect(onTabChange).toHaveBeenCalledWith('setup'));
		expect(button('Previous turn').disabled).toBe(true);
		const runState = await savedRunState();
		expect(runState?.spawnEdit).toBeDefined();
		expect(runState).not.toHaveProperty('undoableRotations');
	});

	it('keeps the order and shows the save error when stepping back cannot be saved', async () => {
		await openChallenge();
		await pressNextTurn();
		await waitFor(() => expect(button('Previous turn').disabled).toBe(false));
		vi.stubGlobal('indexedDB', undefined);

		await fireEvent.click(button('Previous turn'));

		await screen.findByRole('alert');
		expectPageError('Changes could not be saved.');
		expect(labels()).toEqual(['Rook', 'Spawn', 'Aria']);
		expect(button('Previous turn').disabled).toBe(false);
	});

	it('publishes the previous turn to an active live session', async () => {
		const challenge = createRunChallenge();
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				Response.json(
					{
						session: { id: 'session-id', viewerCode: 'A234', challenge },
						reconnectToken: 'secret-reconnect-token'
					},
					{ status: 201 }
				)
			)
			.mockResolvedValue(Response.json({ session: { id: 'session-id', viewerCode: 'A234' } }));
		vi.stubGlobal('fetch', fetchMock);
		render(turnOrderPage, { sharedChallenge: challenge });

		await fireEvent.click(await screen.findByRole('button', { name: 'Start live session' }));
		await screen.findByText('A234');
		await fireEvent.click(button('Next turn'));
		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
		await waitFor(() => expect(button('Previous turn').disabled).toBe(false));
		await fireEvent.click(button('Previous turn'));

		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
		const body = JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body)) as {
			challenge: Challenge;
		};
		expect(body.challenge.runState?.generatedTurnOrder?.[0]).toEqual({
			kind: 'turn',
			turnId: ariaTurnId
		});
	});
});
