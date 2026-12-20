/** Thrown when trying to resume a session that is no longer active. */
class LiveSessionNotFoundError extends Error {
	constructor() {
		super('The live session is no longer active.');
		this.name = 'LiveSessionNotFoundError';
	}
}

export default LiveSessionNotFoundError;
