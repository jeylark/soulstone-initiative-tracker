import type { DeepReadonly } from '#lib/common';
import type LiveSessionCredential from './live-session-credential';
import readLiveSessionApiResponse from './read-live-session-api-response';

/**
 * Ends a live session using its saved DM reconnect credential.
 *
 * An already-missing session is treated as ended so stale credentials can be cleared after a server
 * restart.
 *
 * @param credential Session identifier and reconnect token.
 * @returns A promise that resolves when the session is ended or already missing.
 */
async function endLiveSession(credential: DeepReadonly<LiveSessionCredential>): Promise<void> {
	const response = await fetch(`/api/sessions/${encodeURIComponent(credential.sessionId)}`, {
		method: 'DELETE',
		headers: new Headers([
			['authorization', `Bearer ${credential.reconnectToken}`],
			['content-type', 'application/json']
		])
	});
	if (response.status === 204 || response.status === 404) return;
	await readLiveSessionApiResponse(response);
}

export default endLiveSession;
