import type Challenge from './challenge';

/** Current data-format version for exported or persisted challenge libraries. */
export const CHALLENGE_FORMAT_VERSION = '0.2.1' as const;

/** Persistent library containing saved challenges. */

export default interface ChallengeLibrary {
	/** Data-format version used to interpret this library's data. */
	formatVersion: typeof CHALLENGE_FORMAT_VERSION;
	/** Challenges saved in this library. */
	challenges: Challenge[];
}
