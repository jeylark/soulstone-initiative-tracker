import type { ValidationIssue } from '../challenge-library';

/** Invalid challenge-library data found at the persistence boundary. */
class ChallengeLibraryValidationError extends Error {
	/** Detailed paths and reasons the supplied or stored library failed validation. */
	readonly issues: readonly ValidationIssue[];

	/**
	 * @param issues Validation issues associated with the invalid library.
	 */
	constructor(issues: readonly ValidationIssue[]) {
		super('Challenge library data is invalid.');
		this.name = 'ChallengeLibraryValidationError';
		this.issues = [...issues];
	}
}

export default ChallengeLibraryValidationError;
