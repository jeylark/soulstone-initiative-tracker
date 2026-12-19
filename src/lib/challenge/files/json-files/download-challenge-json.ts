import { type StableId } from '#lib/challenge';
import ChallengeJsonFileError from './challenge-json-file-error';
import serializeLibrary from './serializeLibrary';
import downloadJsonFile from './download-json-file';
import createChallengeFileLibrary from './create-challenge-file-library';
import createFileName from './create-file-name';

/**
 * Downloads one challenge as an uncompressed JSON file.
 * @param value Candidate library containing the challenge.
 * @param challengeId Stable ID of the challenge to download.
 * @returns A promise that resolves once the browser download has started.
 * @throws {ChallengeJsonFileError} If the library is invalid, the challenge is missing, or download fails.
 */

export default async function downloadChallengeJson(
	value: unknown,
	challengeId: StableId
): Promise<void> {
	const library = createChallengeFileLibrary(value, challengeId);
	const challenge = library.challenges[0];
	if (!challenge) {
		throw new ChallengeJsonFileError(
			'challenge-not-found',
			'The selected challenge does not exist in this library.'
		);
	}
	await downloadJsonFile(createFileName(challenge.name), serializeLibrary(library));
}
