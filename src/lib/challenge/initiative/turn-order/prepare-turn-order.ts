import type { Challenge, InitiativeResults } from '#lib/data';
import type { DeepReadonly } from '#lib/common';
import type TieDecision from './tie-decision';
import type TurnOrderPreparation from './turn-order-preparation';
import TurnOrderError from './turn-order-error';
import findUnresolvedTies from './find-unresolved-ties';
import generateTurnOrderWithWarnings from './generate-turn-order-with-warnings';

/**
 * Generates a turn order only if every rolling turn has a result and every same-faction tie is resolved, reporting problems instead of throwing.
 * @param challenge Challenge whose creature turns, placement rules and fairness weight define the order.
 * @param initiativeResults Initiative values collected for rolling turns.
 * @param tieDecisions Orders chosen by the DM for tied same-faction turns.
 * @returns The generated order, every rolling turn missing a result, the unresolved tie groups, or the turns with unresolvable placement.
 * @throws Any error other than {@link TurnOrderError} raised during generation.
 */
function prepareTurnOrder(
	challenge: DeepReadonly<Challenge>,
	initiativeResults: Readonly<InitiativeResults>,
	tieDecisions: readonly TieDecision[] = []
): TurnOrderPreparation {
	const missingTurnIds = challenge.creatures.flatMap((creature) =>
		creature.turns
			.filter((turn) => turn.initiative.kind === 'roll' && initiativeResults[turn.id] === undefined)
			.map((turn) => turn.id)
	);
	if (missingTurnIds.length > 0) {
		return { status: 'missing-results', turnIds: missingTurnIds };
	}

	const unresolvedTies = findUnresolvedTies(challenge, initiativeResults, tieDecisions);
	if (unresolvedTies.length > 0) {
		return { status: 'unresolved-ties', groups: unresolvedTies };
	}

	try {
		const generated = generateTurnOrderWithWarnings(challenge, initiativeResults, tieDecisions);
		return {
			status: 'generated',
			order: generated.order,
			clampedTurnIds: generated.clampedTurnIds
		};
	} catch (error) {
		if (error instanceof TurnOrderError) {
			return { status: 'placement-error', turnIds: error.turnIds };
		}
		throw error;
	}
}

export default prepareTurnOrder;
