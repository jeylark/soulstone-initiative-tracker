import type { StableId } from '#lib/challenge';

/** A conflict or invalid operation while importing a single challenge file. */

export default class ChallengeImportError extends Error {
	/** `challenge-conflict` requires a copy/replace choice; `active-challenge` prevents replacement. */
	readonly code: 'challenge-conflict' | 'active-challenge';
	/** Stable ID of the challenge involved in the conflict. */
	readonly challengeId: StableId;

	/**
	 * @param code Conflict category.
	 * @param challengeId Stable ID of the challenge involved.
	 * @param message Human-readable explanation of the conflict.
	 */
	constructor(code: ChallengeImportError['code'], challengeId: StableId, message: string) {
		super(message);
		this.name = 'ChallengeImportError';
		this.code = code;
		this.challengeId = challengeId;
	}
}
