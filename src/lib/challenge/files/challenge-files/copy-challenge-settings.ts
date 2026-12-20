import { type DeepReadonly } from '#lib/common';
import type { Challenge, ChallengeLibrary } from '#lib/data';
import getLibraryEntityIds from './get-library-entity-ids';
import importChallengeEntities from './import-challenge-entities';

/**
 * Creates a saved challenge copy containing setup settings but no Roll or Run state.
 * @param challenge Saved challenge whose setup settings will be copied.
 * @param library Current library used to avoid reusing any challenge or entity IDs.
 * @returns A new challenge with fresh IDs, remapped internal references, and reset timestamps.
 */

export default function copyChallengeSettings(
	challenge: DeepReadonly<Challenge>,
	library: DeepReadonly<ChallengeLibrary>
): Challenge {
	const usedIds = new Set(
		getLibraryEntityIds({
			...library,
			challenges: [...library.challenges, challenge]
		})
	);
	const copied = importChallengeEntities(challenge, usedIds, {
		areIdsAlwaysFresh: true,
		isRunStateIncluded: false
	}).challenge;
	const copiedAt = new Date();

	return {
		id: copied.id,
		name: copied.name,
		createdAt: copiedAt,
		updatedAt: new Date(copiedAt.getTime()),
		factions: copied.factions,
		npcTypes: copied.npcTypes,
		fairnessWeight: copied.fairnessWeight,
		isFinished: false,
		creatures: copied.creatures
	};
}
