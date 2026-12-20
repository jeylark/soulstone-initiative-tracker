import type { DeepReadonly } from '#lib/common';
import LiveSessionRequestError from './live-session-request-error';

async function readLiveSessionApiResponse(response: DeepReadonly<Response>): Promise<unknown> {
	let body: unknown;
	try {
		body = await response.json();
	} catch {
		throw new LiveSessionRequestError(response.status, 'The server returned an invalid response.');
	}

	if (!response.ok) {
		const message =
			typeof body === 'object' &&
			body !== null &&
			'message' in body &&
			typeof body.message === 'string'
				? body.message
				: 'The live session request failed.';
		throw new LiveSessionRequestError(response.status, message);
	}
	return body;
}

export default readLiveSessionApiResponse;
