import type { DeepReadonly } from '#lib/common';
import type LiveSessionCredential from './live-session-credential';
import type LiveSessionDescriptor from './live-session-descriptor';
import getLiveSessionDescriptor from './get-live-session-descriptor';
import LiveSessionRequestError from './live-session-request-error';
import readLiveSessionApiResponse from './read-live-session-api-response';

/**
 * Regenerates the viewer code for an active session.
 *
 * @param credential Session identifier and reconnect token.
 * @returns Public details for the session with its new viewer code.
 */
async function regenerateViewerCode(
	credential: DeepReadonly<LiveSessionCredential>
): Promise<LiveSessionDescriptor> {
	const response = await fetch(
		`/api/sessions/${encodeURIComponent(credential.sessionId)}/viewer-code`,
		{
			method: 'POST',
			headers: new Headers([
				['authorization', `Bearer ${credential.reconnectToken}`],
				['content-type', 'application/json']
			])
		}
	);
	const body = await readLiveSessionApiResponse(response);
	if (typeof body !== 'object' || body === null || !('session' in body)) {
		throw new LiveSessionRequestError(502, 'The server returned invalid session details.');
	}
	return getLiveSessionDescriptor(body.session);
}

export default regenerateViewerCode;
