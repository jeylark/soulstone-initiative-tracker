/** Error returned by the live-session API, including its HTTP status. */
class LiveSessionRequestError extends Error {
	/** HTTP status returned by the server. */
	readonly status: number;

	/**
	 * @param status HTTP status returned by the server.
	 * @param message Explanation returned by the API or a safe fallback.
	 */
	constructor(status: number, message: string) {
		super(message);
		this.name = 'LiveSessionRequestError';
		this.status = status;
	}
}

export default LiveSessionRequestError;
