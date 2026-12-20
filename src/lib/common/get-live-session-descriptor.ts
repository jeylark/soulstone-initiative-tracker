import LiveSessionRequestError from './live-session-request-error';
import type LiveSessionDescriptor from './live-session-descriptor';

function getLiveSessionDescriptor(value: unknown): LiveSessionDescriptor {
	if (
		typeof value !== 'object' ||
		value === null ||
		!('id' in value) ||
		!('viewerCode' in value) ||
		typeof value.id !== 'string' ||
		typeof value.viewerCode !== 'string'
	) {
		throw new LiveSessionRequestError(502, 'The server returned invalid session details.');
	}
	return { id: value.id, viewerCode: value.viewerCode };
}

export default getLiveSessionDescriptor;
