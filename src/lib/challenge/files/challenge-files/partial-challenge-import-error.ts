import type { ValidationIssue } from '#lib/challenge';

/** The caller must choose whether to import valid sections or abort. */

export default class PartialChallengeImportError extends Error {
	/**
	 * Machine-readable reason the partial import could not proceed:
	 * `partial-import-required` requests a choice; `partial-import-aborted` records cancellation;
	 * `no-importable-data` means no valid content remains for the requested operation.
	 */
	readonly code: 'partial-import-required' | 'partial-import-aborted' | 'no-importable-data';
	/** Validation issues that caused or informed the partial-import decision. */
	readonly issues: readonly ValidationIssue[];

	/**
	 * @param code Reason the partial import could not proceed.
	 * @param issues Validation details associated with the partial file.
	 * @param message Human-readable explanation of the partial-import result.
	 */
	constructor(
		code: PartialChallengeImportError['code'],
		issues: readonly ValidationIssue[],
		message: string
	) {
		super(message);
		this.name = 'PartialChallengeImportError';
		this.code = code;
		this.issues = [...issues];
	}
}
