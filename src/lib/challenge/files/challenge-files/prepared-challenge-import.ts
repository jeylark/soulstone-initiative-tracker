import type { Challenge, ChallengeLibrary } from '#lib/challenge';

/** A prepared library update and the imported or copied challenge. */

export default interface PreparedChallengeImport {
	/** Complete library to persist after the caller confirms the import. */
	readonly library: ChallengeLibrary;
	/** Imported challenge, with IDs adjusted if a copy was requested. */
	readonly challenge: Challenge;
}
