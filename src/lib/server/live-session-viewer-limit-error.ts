/** Thrown when a session already has its configured number of viewer connections. */
class LiveSessionViewerLimitError extends Error {
	constructor() {
		super('This live session has reached its viewer connection limit.');
		this.name = 'LiveSessionViewerLimitError';
	}
}

export default LiveSessionViewerLimitError;
