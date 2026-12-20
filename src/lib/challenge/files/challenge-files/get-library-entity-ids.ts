import type { ChallengeLibrary } from '#lib/data';
import type { DeepReadonly } from '#lib/common';

export default function getLibraryEntityIds(
	library: DeepReadonly<ChallengeLibrary>
): ReadonlySet<string> {
	const ids = new Set<string>();
	library.challenges.forEach((challenge) => {
		ids.add(challenge.id.toLowerCase());
		challenge.factions.forEach(({ id }) => ids.add(id.toLowerCase()));
		challenge.npcTypes.forEach(({ id }) => ids.add(id.toLowerCase()));
		challenge.creatures.forEach((creature) => {
			ids.add(creature.id.toLowerCase());
			creature.turns.forEach(({ id }) => ids.add(id.toLowerCase()));
		});
	});
	return ids;
}
