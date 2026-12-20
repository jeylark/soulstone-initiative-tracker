import {
	CHALLENGE_FORMAT_VERSION,
	type Challenge,
	validateReadableChallengeLibrary
} from '../challenge-library';
import type { DeepReadonly } from '#lib/common';
import { sanitizeChallengeLibraryData } from './raw-sanitizer';
import ChallengeLibraryValidationError from './challenge-library-validation-error';
import getStoredChallenges from './get-stored-challenges';
import readStoredLibraryValue from './read-stored-library-value';
import recoverLibrary from './recover-library';
import writeStoredLibrary from './write-stored-library';

/**
 * Saves a batch of challenges in one write, replacing readable challenges with matching IDs.
 * Unrelated challenges, editable drafts, and unreadable raw records are preserved.
 * @param challenges Challenges to add or replace; all must have distinct identities.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns A promise that resolves after the entire batch has been saved.
 * @throws {ChallengeLibraryValidationError} If any challenge is unreadable, identities conflict, or the stored envelope is unsupported.
 * @throws {ChallengeLibraryStorageError} If storage cannot be accessed or the batch write fails.
 */
async function saveChallengesToLibrary(
	challenges: DeepReadonly<readonly Challenge[]>,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	const storedLibrary = await readStoredLibraryValue(indexedDbFactory);
	const rawChallenges = storedLibrary.hasValue ? getStoredChallenges(storedLibrary.value) : [];
	const recovery = storedLibrary.hasValue
		? recoverLibrary(storedLibrary.value)
		: {
				library: { formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [] },
				unreadableChallenges: []
			};
	const ids = new Set(challenges.map(({ id }) => id.toLowerCase()));
	if (
		recovery.unreadableChallenges.some(
			(entry) =>
				entry.id !== undefined &&
				ids.has(entry.id.toLowerCase()) &&
				!recovery.library.challenges.some(
					(saved) => saved.id.toLowerCase() === entry.id?.toLowerCase()
				)
		)
	) {
		throw new ChallengeLibraryValidationError([
			{ path: '$.id', message: 'An unreadable saved challenge already uses this identifier.' }
		]);
	}
	const result = validateReadableChallengeLibrary(
		sanitizeChallengeLibraryData({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [
				...recovery.library.challenges.filter((saved) => !ids.has(saved.id.toLowerCase())),
				...challenges
			]
		})
	);
	if (!result.isValid) throw new ChallengeLibraryValidationError(result.issues);
	const readableById = new Map(
		result.value.challenges.map((saved) => [saved.id.toLowerCase(), saved])
	);
	const unreadableIndices = new Set(recovery.unreadableChallenges.map((entry) => entry.index));
	const retainedIds = new Set<string>();
	const mergedChallenges = rawChallenges.map((saved, index) => {
		if (unreadableIndices.has(index)) return saved;
		const savedId = (saved as Readonly<Challenge>).id.toLowerCase();
		retainedIds.add(savedId);
		return readableById.get(savedId);
	});
	for (const id of ids) {
		if (!retainedIds.has(id)) mergedChallenges.push(readableById.get(id));
	}
	await writeStoredLibrary(
		{ formatVersion: CHALLENGE_FORMAT_VERSION, challenges: mergedChallenges },
		indexedDbFactory
	);
}

export default saveChallengesToLibrary;
