import { type Challenge, type ChallengeLibrary } from '#lib/data';
import { copyChallenge } from '#lib/challenge';
import type { DeepReadonly } from '#lib/common';
import type ChallengeImportOptions from './challenge-import-options';
import ChallengeImportError from './challenge-import-error';
import getLibraryEntityIds from './get-library-entity-ids';
import importChallengeEntities from './import-challenge-entities';

export default function mergeImportedChallenge(
	library: DeepReadonly<ChallengeLibrary>,
	importedLibrary: DeepReadonly<ChallengeLibrary>,
	options?: ChallengeImportOptions
): Readonly<{ library: ChallengeLibrary; challenge: Challenge }> {
	const importedChallenge = importedLibrary.challenges[0];
	if (!importedChallenge) {
		throw new Error('A validated challenge file must contain one challenge.');
	}

	const existingChallenge = library.challenges.find(
		({ id }) => id.toLowerCase() === importedChallenge.id.toLowerCase()
	);
	if (existingChallenge && !options) {
		throw new ChallengeImportError(
			'challenge-conflict',
			importedChallenge.id,
			'A challenge with this ID already exists. Choose whether to replace it or import a copy.'
		);
	}
	if (
		existingChallenge &&
		options?.resolution === 'replace' &&
		[...options.activeChallengeIds].some(
			(id) => id.toLowerCase() === existingChallenge.id.toLowerCase()
		)
	) {
		throw new ChallengeImportError(
			'active-challenge',
			existingChallenge.id,
			'An active challenge cannot be replaced. Import a copy or end the active session first.'
		);
	}

	const isReplacing = existingChallenge !== undefined && options?.resolution === 'replace';
	const retainedChallenges = (
		isReplacing
			? library.challenges.filter(
					({ id }) => id.toLowerCase() !== existingChallenge.id.toLowerCase()
				)
			: library.challenges
	).map(copyChallenge);
	const retainedLibrary = { ...library, challenges: retainedChallenges };
	const usedIds = new Set(getLibraryEntityIds(retainedLibrary));
	if (options?.resolution === 'copy') {
		for (const id of getLibraryEntityIds(importedLibrary)) usedIds.add(id);
	}
	const remapped = importChallengeEntities(importedChallenge, usedIds);
	const sanitizedChallenge = copyChallenge(remapped.challenge);
	const copyTimestamp = options?.resolution === 'copy' ? new Date() : undefined;
	const remappedChallenge =
		copyTimestamp === undefined
			? sanitizedChallenge
			: {
					...sanitizedChallenge,
					createdAt: new Date(copyTimestamp.getTime()),
					updatedAt: new Date(copyTimestamp.getTime())
				};
	const challenge: Challenge = remappedChallenge;
	const nextLibrary: ChallengeLibrary = {
		formatVersion: library.formatVersion,
		challenges: [...retainedChallenges, challenge]
	};

	return { library: nextLibrary, challenge };
}
