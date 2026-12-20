import type { Challenge, GeneratedTurnOrder, InitiativeResults } from '#lib/data';
import type { DeepReadonly } from '#lib/common';
import type TieDecision from './tie-decision';
import generateTurnOrderWithWarnings from './generate-turn-order-with-warnings';

/**
 * Generates a turn order from a challenge's setup and collected initiative results.
 * The challenge's `fairnessWeight` balances faction distribution against initiative:
 * 0	Pure value-based merge
 * 1	Value has strong influence
 * 3	Balanced approach
 * 5	Stronger distribution fairness
 * 10+	Nearly proportional round-robin
 * @param challenge Challenge whose creature turns, placement rules and fairness weight define the order.
 * @param initiativeResults Initiative values collected for rolling turns.
 * @param tieDecisions Orders chosen by the DM for tied same-faction turns; tied turns without a decision keep setup order.
 * @returns Generated play order of turn entries followed by the Spawn entry.
 * @throws {TurnOrderError} If relative targets are missing, placements form a cycle, or sibling indices are invalid.
 */
function generateTurnOrder(
	challenge: DeepReadonly<Challenge>,
	initiativeResults: Readonly<InitiativeResults>,
	tieDecisions: readonly TieDecision[] = []
): GeneratedTurnOrder {
	return generateTurnOrderWithWarnings(challenge, initiativeResults, tieDecisions).order;
}

export default generateTurnOrder;
