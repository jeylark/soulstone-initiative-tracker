import type { DeepReadonly } from '#lib/common';
import type { Challenge } from '#lib/data';
import type LiveSessionCredential from './live-session-credential';
import type LiveSessionDescriptor from './live-session-descriptor';
import getLiveSessionDescriptor from './get-live-session-descriptor';
import LiveSessionRequestError from './live-session-request-error';
import readLiveSessionApiResponse from './read-live-session-api-response';

/**
 * Sends the latest challenge snapshot to an active live session.
 *
 * @param credential Session identifier and reconnect token.
 * @param challenge Latest challenge snapshot to publish.
 * @returns Public details for the active session.
 */
async function updateLiveSession(
	credential: DeepReadonly<LiveSessionCredential>,
	challenge: DeepReadonly<Challenge>
): Promise<LiveSessionDescriptor> {
	const response = await fetch(`/api/sessions/${encodeURIComponent(credential.sessionId)}`, {
		method: 'PUT',
		headers: new Headers([
			['authorization', `Bearer ${credential.reconnectToken}`],
			['content-type', 'application/json']
		]),
		body: JSON.stringify({ challenge })
	});
	const body = await readLiveSessionApiResponse(response);
	if (typeof body !== 'object' || body === null || !('session' in body)) {
		throw new LiveSessionRequestError(502, 'The server returned invalid session details.');
	}
	return getLiveSessionDescriptor(body.session);
}

export default updateLiveSession;
