/** Thrown when creating a session would exceed the registry's configured capacity. */
class LiveSessionLimitError extends Error {
	constructor() {
		super('The server has reached its active session limit.');
		this.name = 'LiveSessionLimitError';
	}
}

export default LiveSessionLimitError;
