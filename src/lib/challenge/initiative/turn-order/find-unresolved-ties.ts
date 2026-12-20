import type { Challenge, InitiativeResults, StableId } from '#lib/data';
import type { DeepReadonly } from '#lib/common';
import type TieDecision from './tie-decision';
import findInitiativeTies from './find-initiative-ties';

function sameMembers(a: readonly StableId[], b: readonly StableId[]): boolean {
	return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * Finds tie groups that none of the decisions orders.
 * A decision resolves a group only when it contains exactly the group's turns.
 * @param challenge Challenge whose creature turns define factions and static initiatives.
 * @param initiativeResults Initiative values collected for rolling turns.
 * @param tieDecisions Orders the DM chose for tied groups.
 * @returns Each unresolved group of tied turn IDs, in setup order.
 */
function findUnresolvedTies(
	challenge: DeepReadonly<Challenge>,
	initiativeResults: Readonly<InitiativeResults>,
	tieDecisions: readonly TieDecision[] = []
): StableId[][] {
	return findInitiativeTies(challenge, initiativeResults).filter(
		(group) => !tieDecisions.some((decision) => sameMembers(decision, group))
	);
}

export default findUnresolvedTies;
