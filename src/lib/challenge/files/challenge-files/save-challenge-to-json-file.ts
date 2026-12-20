import { type DeepReadonly } from '#lib/common';
import { type ChallengeLibrary, type StableId } from '#lib/data';
import { downloadChallengeJson } from '#lib/challenge';

/**
 * Saves a challenge snapshot, including its current run state, as an uncompressed JSON file.
 * @param library Library containing the challenge to export.
 * @param challengeId Stable ID of the challenge to save.
 * @returns A promise that resolves once the browser download has started.
 * @throws If the challenge is missing, the library is invalid, or the browser download fails.
 */

export default async function saveChallengeToJsonFile(
	library: DeepReadonly<ChallengeLibrary>,
	challengeId: StableId
): Promise<void> {
	await downloadChallengeJson(library, challengeId);
}
