import { type ChallengeLibrary, type StableId } from '#lib/challenge';
import ChallengeJsonFileError from './challenge-json-file-error';
import getValidatedLibrary from './get-validated-library';

export default function createChallengeFileLibrary(
	libraryValue: unknown,
	challengeId: StableId
): ChallengeLibrary {
	const library = getValidatedLibrary(libraryValue);
	const challenge = library.challenges.find((entry) => entry.id === challengeId);
	if (!challenge) {
		throw new ChallengeJsonFileError(
			'challenge-not-found',
			'The selected challenge does not exist in this library.'
		);
	}

	return {
		formatVersion: library.formatVersion,
		challenges: [challenge]
	};
}
