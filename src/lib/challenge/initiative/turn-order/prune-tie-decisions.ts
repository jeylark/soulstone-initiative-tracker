import type { Challenge, InitiativeResults, StableId } from '#lib/data';
import type { DeepReadonly } from '#lib/common';
import type TieDecision from './tie-decision';
import findInitiativeTies from './find-initiative-ties';

function sameMembers(a: readonly StableId[], b: readonly StableId[]): boolean {
	return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * Drops decisions that no longer match a current tie group.
 * @param challenge Challenge whose creature turns define factions and static initiatives.
 * @param initiativeResults Initiative values collected for rolling turns.
 * @param tieDecisions Orders the DM chose for tied groups.
 * @returns The decisions whose members exactly match a current tie group.
 */
function pruneTieDecisions(
	challenge: DeepReadonly<Challenge>,
	initiativeResults: Readonly<InitiativeResults>,
	tieDecisions: readonly TieDecision[]
): StableId[][] {
	const ties = findInitiativeTies(challenge, initiativeResults);
	return tieDecisions
		.filter((decision) => ties.some((group) => sameMembers(decision, group)))
		.map((decision) => [...decision]);
}

export default pruneTieDecisions;
