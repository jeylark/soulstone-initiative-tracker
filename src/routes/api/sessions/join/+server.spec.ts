import { describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/common';
import { type Challenge } from '#lib/data';
import { InMemoryLiveSessionRegistry, liveSessionRegistry } from '#lib/server';
import { createSetupChallenge } from '#routes/challenges';
import { POST } from './+server';
import type { DeepReadonly } from '#lib/common';

function createChallenge(): Challenge {
	const challenge = createSetupChallenge();
	challenge.name = 'Ashen Company';
	const visibleTurnId = createUuid();
	const hiddenTurnId = createUuid();
	challenge.creatures = [
		{
			id: createUuid(),
			kind: 'character',
			name: 'Visible character',
			factionId: challenge.factions[0]!.id,
			isHidden: false,
			turns: [{ id: visibleTurnId, initiative: { kind: 'static', value: 8 } }]
		},
		{
			id: createUuid(),
			kind: 'character',
			name: 'Hidden character',
			factionId: challenge.factions[1]!.id,
			isHidden: true,
			turns: [{ id: hiddenTurnId, initiative: { kind: 'static', value: 4 } }]
		}
	];
	challenge.runState = {
		initiativeResults: {},
		generatedTurnOrder: [
			{ kind: 'turn', turnId: visibleTurnId },
			{ kind: 'turn', turnId: hiddenTurnId },
			{ kind: 'spawn' }
		]
	};
	return challenge;
}

function createRequest(body: unknown): Request {
	return new Request('http://localhost/api/sessions/join', {
		method: 'POST',
		headers: new Headers([['content-type', 'application/json']]),
		body: JSON.stringify(body)
	});
}

describe('POST /api/sessions/join', () => {
	it('returns the visible turn order without exposing hidden creatures or DM credentials', async () => {
		const challenge = createChallenge();
		const { session, reconnectToken } = liveSessionRegistry.create(challenge);

		const response = await POST({
			request: createRequest({ viewerCode: session.viewerCode.toLowerCase() })
		} as never);
		const body = await response.json();

		expect(response.status).toBe(200);
		expect(body.session).toEqual({ id: session.id, viewerCode: session.viewerCode });
		expect(body.challengeName).toBe(challenge.name);
		expect(
			body.turnOrder.map((item: DeepReadonly<{ kind: string; display?: { label: string } }>) =>
				item.kind === 'turn' ? item.display?.label : 'Spawn'
			)
		).toEqual(['Visible character', 'Spawn']);
		expect(JSON.stringify(body)).not.toContain('Hidden character');
		expect(JSON.stringify(body)).not.toContain(reconnectToken);
		liveSessionRegistry.end(session.id);
	});

	it('accepts a regenerated eight-character viewer code', async () => {
		const { session, reconnectToken } = liveSessionRegistry.create(createChallenge());
		const regeneratedSession = liveSessionRegistry.regenerateViewerCode(session.id, reconnectToken);
		expect(regeneratedSession.viewerCode).toHaveLength(4);

		const response = await POST({
			request: createRequest({ viewerCode: regeneratedSession.viewerCode })
		} as never);

		expect(response.status).toBe(200);
		expect((await response.json()).session.viewerCode).toBe(regeneratedSession.viewerCode);
		liveSessionRegistry.end(session.id);
	});

	it('rejects a body that is not JSON', async () => {
		const request = new Request('http://localhost/api/sessions/join', {
			method: 'POST',
			body: '{not json'
		});

		const response = await POST({ request } as never);

		expect(response.status).toBe(400);
		expect(await response.json()).toEqual({ message: 'The request body must be valid JSON.' });
	});

	it.each([{}, { viewerCode: 1234 }, { viewerCode: 'ABCDEF' }, { viewerCode: 'ABCI' }, []])(
		'rejects a missing or malformed viewer code in %j',
		async (body) => {
			const response = await POST({ request: createRequest(body) } as never);

			expect(response.status).toBe(400);
			expect(await response.json()).toEqual({ message: 'The viewer code is invalid.' });
		}
	);

	it('rejects a malformed viewer code', async () => {
		const response = await POST({ request: createRequest({ viewerCode: 'ABC' }) } as never);

		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({ message: 'The viewer code is invalid.' });
	});

	it('reports an expired session as not found', async () => {
		vi.useFakeTimers();
		try {
			const registry = new InMemoryLiveSessionRegistry({
				maxActiveSessions: 1,
				sessionInactivityTimeoutMs: 1_000
			});
			vi.spyOn(liveSessionRegistry, 'findByViewerCode').mockImplementation(
				registry.findByViewerCode.bind(registry)
			);
			const { session } = registry.create(createChallenge());
			vi.advanceTimersByTime(999);
			expect(
				(await POST({ request: createRequest({ viewerCode: session.viewerCode }) } as never)).status
			).toBe(200);

			vi.advanceTimersByTime(1);
			const response = await POST({
				request: createRequest({ viewerCode: session.viewerCode })
			} as never);

			expect(response.status).toBe(404);
			expect(await response.json()).toMatchObject({
				message: 'No active session was found for this code.'
			});
		} finally {
			vi.restoreAllMocks();
			vi.useRealTimers();
		}
	});

	it('reports an ended session as not found', async () => {
		const { session } = liveSessionRegistry.create(createChallenge());
		liveSessionRegistry.end(session.id);

		const response = await POST({
			request: createRequest({ viewerCode: session.viewerCode })
		} as never);

		expect(response.status).toBe(404);
		expect(await response.json()).toMatchObject({
			message: 'No active session was found for this code.'
		});
	});
});
