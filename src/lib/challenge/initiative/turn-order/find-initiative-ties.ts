import type { Challenge, InitiativeResults, StableId } from '#lib/data';
import type { DeepReadonly } from '#lib/common';
import filterFactionTurns from './filter-faction-turns';

/**
 * Finds groups of turns in the same faction that have equal initiative.
 * Hooked turns and rolling turns without a result are ignored.
 * @param challenge Challenge whose creature turns define factions and static initiatives.
 * @param initiativeResults Initiative values collected for rolling turns.
 * @returns Each group of two or more tied turn IDs, in setup order.
 */
function findInitiativeTies(
	challenge: DeepReadonly<Challenge>,
	initiativeResults: Readonly<InitiativeResults>
): StableId[][] {
	const [turnsByFaction] = filterFactionTurns(challenge, initiativeResults);
	const ties: StableId[][] = [];
	for (const factionTurns of turnsByFaction.values()) {
		const groups = new Map<number, StableId[]>();
		for (const turn of factionTurns) {
			let group = groups.get(turn.initiative);
			if (!group) {
				group = [];
				groups.set(turn.initiative, group);
			}
			group.push(turn.id);
		}
		ties.push(...groups.values().filter((group) => group.length > 1));
	}
	return ties;
}

export default findInitiativeTies;
