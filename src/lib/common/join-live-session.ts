import type { ViewerTurnOrderDisplayItem } from '#lib/challenge';
import type LiveViewerSession from './live-viewer-session';
import getLiveSessionDescriptor from './get-live-session-descriptor';
import LiveSessionRequestError from './live-session-request-error';
import readLiveSessionApiResponse from './read-live-session-api-response';

/**
 * Looks up an active live session using its viewer code.
 *
 * @param viewerCode Four- or eight-character code supplied by the viewer.
 * @returns Public session details and its minimal viewer-safe turn order.
 */
async function joinLiveSession(viewerCode: string): Promise<LiveViewerSession> {
	const response = await fetch('/api/sessions/join', {
		method: 'POST',
		headers: new Headers([['content-type', 'application/json']]),
		body: JSON.stringify({ viewerCode })
	});
	const body = await readLiveSessionApiResponse(response);
	if (
		typeof body !== 'object' ||
		body === null ||
		!('session' in body) ||
		!('challengeName' in body) ||
		!('turnOrder' in body) ||
		typeof body.challengeName !== 'string' ||
		!Array.isArray(body.turnOrder)
	) {
		throw new LiveSessionRequestError(502, 'The server returned invalid session details.');
	}
	return {
		session: getLiveSessionDescriptor(body.session),
		challengeName: body.challengeName,
		turnOrder: body.turnOrder as ViewerTurnOrderDisplayItem[]
	};
}

export default joinLiveSession;
