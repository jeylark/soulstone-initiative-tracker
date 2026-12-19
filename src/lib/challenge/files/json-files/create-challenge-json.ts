import { type StableId } from '#lib/challenge';
import serializeLibrary from './serializeLibrary';
import createChallengeFileLibrary from './create-challenge-file-library';

/**
 * Creates a readable JSON file containing one challenge.
 * @param value Candidate library containing the challenge.
 * @param challengeId Stable ID of the challenge to include.
 * @returns Pretty-printed JSON in the versioned library format.
 * @throws {ChallengeJsonFileError} If the library is invalid or the challenge does not exist.
 */

export default function createChallengeJson(value: unknown, challengeId: StableId): string {
	const challengeFile = createChallengeFileLibrary(value, challengeId);
	return serializeLibrary(challengeFile);
}
