/** Thrown when a session exists but the supplied DM reconnect credential is invalid. */
class LiveSessionAuthorizationError extends Error {
	constructor() {
		super('The reconnect credential is invalid.');
		this.name = 'LiveSessionAuthorizationError';
	}
}

export default LiveSessionAuthorizationError;
