import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/common';
import { type Challenge } from '#lib/data';
import { InMemoryLiveSessionRegistry, liveSessionRegistry } from '#lib/server';
import { POST } from './+server';

afterEach(() => {
	vi.restoreAllMocks();
});

function createChallenge(): Challenge {
	const now = new Date('2026-11-03T12:00:00.000Z');
	return {
		id: createUuid(),
		name: 'The Sunken Hall',
		createdAt: now,
		updatedAt: now,
		factions: [],
		npcTypes: [],
		fairnessWeight: 0,
		isFinished: false,
		creatures: []
	};
}

describe('POST /api/sessions', () => {
	it('creates a session from a validated challenge snapshot', async () => {
		const challenge = createChallenge();
		const request = new Request('http://localhost/api/sessions', {
			method: 'POST',
			headers: new Headers([['content-type', 'application/json']]),
			body: JSON.stringify({ challenge })
		});

		const response = await POST({ request } as never);
		const body = await response.json();

		expect(response.status).toBe(201);
		expect(body.session).toHaveProperty('turnOrder');
		expect(body.session.challengeName).toBe(challenge.name);
		expect(body.session).not.toHaveProperty('challenge');
		expect(JSON.stringify(body)).not.toContain(challenge.id);
		expect(body.reconnectToken).toBeTruthy();
		expect(liveSessionRegistry.resume(body.session.id, body.reconnectToken).turnOrder).toEqual([]);
		liveSessionRegistry.end(body.session.id);
	});

	it('refuses a new session at the session limit and keeps the existing session', async () => {
		const registry = new InMemoryLiveSessionRegistry({ maxActiveSessions: 1 });
		vi.spyOn(liveSessionRegistry, 'create').mockImplementation(registry.create.bind(registry));
		const { session, reconnectToken } = registry.create(createChallenge());
		const request = new Request('http://localhost/api/sessions', {
			method: 'POST',
			headers: new Headers([['content-type', 'application/json']]),
			body: JSON.stringify({ challenge: createChallenge() })
		});

		const response = await POST({ request } as never);
		const body = await response.json();

		expect(response.status).toBe(503);
		expect(body).toEqual({ message: 'The server has reached its active session limit.' });
		expect(body).not.toHaveProperty('reconnectToken');
		expect(registry.resume(session.id, reconnectToken)).toEqual(session);
		expect(registry.findByViewerCode(session.viewerCode)).toEqual(session);
		registry.end(session.id);
	});

	it('refuses every session when the session limit is zero', async () => {
		const registry = new InMemoryLiveSessionRegistry({ maxActiveSessions: 0 });
		vi.spyOn(liveSessionRegistry, 'create').mockImplementation(registry.create.bind(registry));
		const request = new Request('http://localhost/api/sessions', {
			method: 'POST',
			headers: new Headers([['content-type', 'application/json']]),
			body: JSON.stringify({ challenge: createChallenge() })
		});

		expect((await POST({ request } as never)).status).toBe(503);
	});

	it('rejects a body that is not JSON without creating a session', async () => {
		const create = vi.spyOn(liveSessionRegistry, 'create');
		const request = new Request('http://localhost/api/sessions', {
			method: 'POST',
			body: '{not json'
		});

		const response = await POST({ request } as never);

		expect(response.status).toBe(400);
		expect(await response.json()).toEqual({ message: 'The request body must be valid JSON.' });
		expect(create).not.toHaveBeenCalled();
	});

	it('rejects a body without a challenge without creating a session', async () => {
		const create = vi.spyOn(liveSessionRegistry, 'create');
		const request = new Request('http://localhost/api/sessions', {
			method: 'POST',
			body: JSON.stringify([])
		});

		const response = await POST({ request } as never);

		expect(response.status).toBe(400);
		expect(create).not.toHaveBeenCalled();
	});

	it('rejects malformed or invalid challenge requests without creating a session', async () => {
		const invalidRequest = new Request('http://localhost/api/sessions', {
			method: 'POST',
			headers: new Headers([['content-type', 'application/json']]),
			body: JSON.stringify({ challenge: { name: 'Incomplete' } })
		});

		const response = await POST({ request: invalidRequest } as never);

		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({
			message: 'The challenge is invalid.',
			issues: expect.arrayContaining([expect.objectContaining({ path: '$.challenges[0].id' })])
		});
	});
});
