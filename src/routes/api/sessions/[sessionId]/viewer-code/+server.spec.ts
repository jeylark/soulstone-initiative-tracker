import { describe, expect, it, vi } from 'vitest';
import { createUuid } from '#lib/common';
import { type Challenge } from '#lib/data';
import { InMemoryLiveSessionRegistry, liveSessionRegistry } from '#lib/server';
import { POST } from './+server';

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

describe('POST /api/sessions/[sessionId]/viewer-code', () => {
	it('regenerates the viewer code for an authorized session', async () => {
		const { session, reconnectToken } = liveSessionRegistry.create(createChallenge());
		const request = new Request(`http://localhost/api/sessions/${session.id}/viewer-code`, {
			method: 'POST',
			headers: new Headers([['authorization', `Bearer ${reconnectToken}`]])
		});

		const response = await POST({ params: { sessionId: session.id }, request } as never);
		const body = await response.json();

		expect(response.status).toBe(200);
		expect(body.session.id).toBe(session.id);
		expect(body.session.viewerCode).not.toBe(session.viewerCode);
		expect(liveSessionRegistry.findByViewerCode(session.viewerCode)).toBeUndefined();
		expect(liveSessionRegistry.findByViewerCode(body.session.viewerCode)).toMatchObject({
			id: session.id
		});
		liveSessionRegistry.end(session.id);
	});

	it('reports an expired session as not found even with the valid credential', async () => {
		vi.useFakeTimers();
		try {
			const registry = new InMemoryLiveSessionRegistry({
				maxActiveSessions: 1,
				sessionInactivityTimeoutMs: 1_000
			});
			vi.spyOn(liveSessionRegistry, 'regenerateViewerCode').mockImplementation(
				registry.regenerateViewerCode.bind(registry)
			);
			const { session, reconnectToken } = registry.create(createChallenge());
			vi.advanceTimersByTime(1_000);
			const request = new Request(`http://localhost/api/sessions/${session.id}/viewer-code`, {
				method: 'POST',
				headers: new Headers([['authorization', `Bearer ${reconnectToken}`]])
			});

			const response = await POST({ params: { sessionId: session.id }, request } as never);

			expect(response.status).toBe(404);
			expect(registry.findByViewerCode(session.viewerCode)).toBeUndefined();
		} finally {
			vi.restoreAllMocks();
			vi.useRealTimers();
		}
	});

	it('rejects an incorrect credential and keeps the current viewer code', async () => {
		const { session } = liveSessionRegistry.create(createChallenge());
		const request = new Request(`http://localhost/api/sessions/${session.id}/viewer-code`, {
			method: 'POST',
			headers: new Headers([['authorization', 'Bearer incorrect-token']])
		});

		const response = await POST({ params: { sessionId: session.id }, request } as never);

		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({ message: 'The reconnect credential is invalid.' });
		expect(liveSessionRegistry.findByViewerCode(session.viewerCode)).toEqual(session);
		liveSessionRegistry.end(session.id);
	});

	it('rejects missing credentials and reports an ended session', async () => {
		const { session, reconnectToken } = liveSessionRegistry.create(createChallenge());
		const unauthorizedRequest = new Request(
			`http://localhost/api/sessions/${session.id}/viewer-code`,
			{
				method: 'POST'
			}
		);
		const notFoundRequest = new Request(`http://localhost/api/sessions/${session.id}/viewer-code`, {
			method: 'POST',
			headers: new Headers([['authorization', `Bearer ${reconnectToken}`]])
		});

		const unauthorized = await POST({
			params: { sessionId: session.id },
			request: unauthorizedRequest
		} as never);
		liveSessionRegistry.end(session.id);
		const notFound = await POST({
			params: { sessionId: session.id },
			request: notFoundRequest
		} as never);

		expect(unauthorized.status).toBe(401);
		expect(notFound.status).toBe(404);
	});
});
