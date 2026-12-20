import type Challenge from './challenge';
import { CHALLENGE_FORMAT_VERSION } from './migration';

/** Persistent library containing saved challenges. */
export default interface ChallengeLibrary {
	/** Data-format version used to interpret this library's data. */
	formatVersion: typeof CHALLENGE_FORMAT_VERSION;
	/** Challenges saved in this library. */
	challenges: Challenge[];
}
