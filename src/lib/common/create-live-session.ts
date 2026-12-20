import type { DeepReadonly } from '#lib/common';
import type { Challenge } from '#lib/data';
import type LiveSessionDescriptor from './live-session-descriptor';
import getLiveSessionDescriptor from './get-live-session-descriptor';
import LiveSessionRequestError from './live-session-request-error';
import readLiveSessionApiResponse from './read-live-session-api-response';

/**
 * Creates a server session from the current challenge snapshot.
 *
 * @param challenge Challenge snapshot to project into the read-only viewer's display data.
 * @returns Public session details and the reconnect token, which must be persisted separately.
 */
async function createLiveSession(
	challenge: DeepReadonly<Challenge>
): Promise<Readonly<{ session: LiveSessionDescriptor; reconnectToken: string }>> {
	const response = await fetch('/api/sessions', {
		method: 'POST',
		headers: new Headers([['content-type', 'application/json']]),
		body: JSON.stringify({ challenge })
	});
	const body = await readLiveSessionApiResponse(response);
	if (
		typeof body !== 'object' ||
		body === null ||
		!('session' in body) ||
		!('reconnectToken' in body) ||
		typeof body.reconnectToken !== 'string'
	) {
		throw new LiveSessionRequestError(502, 'The server returned invalid session details.');
	}
	return {
		session: getLiveSessionDescriptor(body.session),
		reconnectToken: body.reconnectToken
	};
}

export default createLiveSession;
