import type ChallengeLibrary from '../challenge-library';
import type UnreadableChallenge from './unreadable-challenge';

/** Browser-library recovery result, separating editable records from unreadable diagnostics. */
interface ChallengeLibraryLoadResult {
	/** Sanitized readable challenges, including those with repairable Setup errors. */
	readonly library: ChallengeLibrary;
	/** Unreadable records that remain stored until explicitly replaced by a whole-library operation. */
	readonly unreadableChallenges: readonly UnreadableChallenge[];
}

export default ChallengeLibraryLoadResult;
