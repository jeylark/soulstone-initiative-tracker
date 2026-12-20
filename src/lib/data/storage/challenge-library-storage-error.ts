/** Failure to access or update browser challenge-library storage. */
class ChallengeLibraryStorageError extends Error {
	/** Underlying IndexedDB exception, when the browser provided one. */
	readonly cause: DOMException | null;

	/**
	 * @param message Human-readable description of the storage failure.
	 * @param cause Underlying IndexedDB exception, if available.
	 */
	constructor(message: string, cause: DOMException | null = null) {
		super(message);
		this.name = 'ChallengeLibraryStorageError';
		this.cause = cause;
	}
}

export default ChallengeLibraryStorageError;
