import { type ValidationIssue } from '#lib/challenge';

/** Failure while reading, validating, or writing challenge and library JSON files. */

export default class ChallengeJsonFileError extends Error {
	/** Machine-readable category describing the file-operation failure. */
	readonly code:
		| 'invalid-json'
		| 'invalid-library'
		| 'unsupported-version'
		| 'challenge-not-found'
		| 'invalid-challenge-file'
		| 'file-read-failed'
		| 'migration-required'
		| 'migration-declined'
		| 'browser-unavailable'
		| 'download-failed';
	/** Validation issues associated with invalid or partially readable data. */
	readonly issues: readonly ValidationIssue[];
	/** Underlying parse, read, serialization, or download failure when available. */
	readonly cause: unknown;

	/**
	 * @param code Machine-readable category describing the failure.
	 * @param message Human-readable explanation of the failure.
	 * @param issues Validation details associated with the failure.
	 * @param cause Underlying error when one caused the failure.
	 */
	constructor(
		code: ChallengeJsonFileError['code'],
		message: string,
		issues: readonly ValidationIssue[] = [],
		cause: unknown = null
	) {
		super(message);
		this.name = 'ChallengeJsonFileError';
		this.code = code;
		this.issues = [...issues];
		this.cause = cause;
	}
}
