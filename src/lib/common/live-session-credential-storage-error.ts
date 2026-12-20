/** Failure to read or update DM reconnect credentials in IndexedDB. */
class LiveSessionCredentialStorageError extends Error {
	/**
	 * @param message Human-readable description of the storage failure.
	 */
	constructor(message: string) {
		super(message);
		this.name = 'LiveSessionCredentialStorageError';
	}
}

export default LiveSessionCredentialStorageError;
