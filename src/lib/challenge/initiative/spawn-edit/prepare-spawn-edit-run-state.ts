import { type DeepReadonly } from '#lib/common';
import {
	getChallengeSetupIssues,
	type Challenge,
	type ChallengeRunState,
	type GeneratedTurnOrder
} from '#lib/data';
import { prepareTurnOrder, pruneTieDecisions } from '#lib/challenge';
import type SpawnEditPreparation from './spawn-edit-preparation';

/**
 * Regenerates the turn order for a challenge in Spawn editing when its data is valid.
 * @param challenge Challenge whose run state has an active Spawn editing state.
 * @returns The run state with the regenerated order (Spawn first, editing still active, Spawn count and results unchanged, undoable rotations cleared, stale tie decisions dropped), why regeneration is blocked, or that the challenge is not being edited.
 */
export default function prepareSpawnEditRunState(
	challenge: DeepReadonly<Challenge>
): SpawnEditPreparation {
	const runState = challenge.runState;
	if (!runState?.spawnEdit) return { status: 'not-editing' };
	if (getChallengeSetupIssues(challenge).length > 0) return { status: 'blocked' };

	const preparation = prepareTurnOrder(
		challenge,
		runState.initiativeResults,
		runState.tieDecisions
	);
	if (preparation.status !== 'generated') return { status: 'blocked', issue: preparation };

	const turns = preparation.order.filter((entry) => entry.kind === 'turn');
	const generatedTurnOrder: GeneratedTurnOrder = [{ kind: 'spawn' }, ...turns];
	const nextRunState = structuredClone(runState) as ChallengeRunState;
	nextRunState.generatedTurnOrder = generatedTurnOrder;
	if (runState.tieDecisions !== undefined) {
		nextRunState.tieDecisions = pruneTieDecisions(
			challenge,
			runState.initiativeResults,
			runState.tieDecisions
		);
	}
	// A regenerated order is a new starting point, so Previous turn has nothing to undo.
	delete nextRunState.undoableRotations;
	const isChanged =
		runState.undoableRotations !== undefined ||
		JSON.stringify(nextRunState.generatedTurnOrder) !==
			JSON.stringify(runState.generatedTurnOrder) ||
		JSON.stringify(nextRunState.tieDecisions) !== JSON.stringify(runState.tieDecisions);
	return { status: 'ready', runState: nextRunState, isChanged };
}
