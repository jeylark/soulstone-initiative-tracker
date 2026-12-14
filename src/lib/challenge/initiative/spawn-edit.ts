import type { DeepReadonly } from '../../DeepReadonly';
import { getChallengeSetupIssues } from '../core/setup-validation';
import type { Challenge, ChallengeRunState, GeneratedTurnOrder } from '../core/model';
import { prepareTurnOrder, pruneTieDecisions, type TurnOrderPreparation } from './turn-order';

/** Outcome of {@link prepareSpawnEditRunState}. */
export type SpawnEditPreparation =
	| {
			/** The challenge is not in Spawn editing, so there is nothing to regenerate. */
			readonly status: 'not-editing';
	  }
	| {
			/** The order cannot be regenerated yet, so the saved order stays as it is. */
			readonly status: 'blocked';
			/** Missing results, unresolved ties, or invalid placement; absent when the setup is invalid. */
			readonly issue?: Exclude<TurnOrderPreparation, { readonly status: 'generated' }>;
	  }
	| {
			/** The challenge data is valid and the order can be regenerated. */
			readonly status: 'ready';
			/** Run state with the regenerated order, Spawn first, and Spawn editing still active. */
			readonly runState: ChallengeRunState;
			/** Whether the regenerated order or tie decisions differ from the saved run state. */
			readonly isChanged: boolean;
	  };

/**
 * Regenerates the turn order for a challenge in Spawn editing when its data is valid.
 * @param challenge Challenge whose run state has an active Spawn editing state.
 * @returns The run state with the regenerated order (Spawn first, editing still active, Spawn count and results unchanged, undoable rotations cleared, stale tie decisions dropped), why regeneration is blocked, or that the challenge is not being edited.
 */
export function prepareSpawnEditRunState(challenge: DeepReadonly<Challenge>): SpawnEditPreparation {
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
