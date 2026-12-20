import type { StableId } from '#lib/data';
import type TieDecision from './tie-decision';

/**
 * Drops the decisions for every tie group containing a turn, as when the turn is rerolled.
 * @param tieDecisions Orders the DM chose for tied groups.
 * @param turnId ID of the turn whose groups lose their decisions.
 * @returns The remaining decisions.
 */
function discardTieDecisionsForTurn(
	tieDecisions: readonly TieDecision[],
	turnId: StableId
): StableId[][] {
	return tieDecisions.filter((decision) => !decision.includes(turnId)).map((d) => [...d]);
}

export default discardTieDecisionsForTurn;
