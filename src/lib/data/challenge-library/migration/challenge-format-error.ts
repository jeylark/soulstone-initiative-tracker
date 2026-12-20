/** A malformed or unsupported challenge-library envelope. */
export default class ChallengeFormatError extends Error {
	/** Whether the envelope is malformed or has an unsupported version. */
	readonly code: 'invalid-library' | 'unsupported-version';

	/**
	 * @param code Category of the format error.
	 * @param message Explanation suitable for diagnostics.
	 */
	constructor(code: ChallengeFormatError['code'], message: string) {
		super(message);
		this.name = 'ChallengeFormatError';
		this.code = code;
	}
}
