import type { ChallengeRunState, GeneratedTurnOrder, StableId } from '../core/model';
import type { DeepReadonly } from '../../DeepReadonly';

/**
 * Advances a running challenge to its next turn by rotating the generated order:
 * the first (current) entry moves to the end, followed by any hidden turns at
 * the front of the order. Advancing past the Spawn entry counts one completed
 * Spawn step.
 * @param runState Run state whose generated turn order should be rotated.
 * @param hiddenTurnIds IDs of creature turns to rotate past when selecting the next current entry.
 * @returns A new run state with the rotated order, updated spawn count, and the rotations that Previous turn can undo (restarting at the rotation that completes Spawn), or an unchanged copy when no order has been generated.
 */
export function advanceTurn(
	runState: DeepReadonly<ChallengeRunState>,
	hiddenTurnIds: ReadonlySet<StableId> = new Set()
): ChallengeRunState {
	const order = runState.generatedTurnOrder;
	if (!order || order.length === 0) return structuredClone(runState) as ChallengeRunState;

	let nextOrder = structuredClone(order) as GeneratedTurnOrder;
	const next = structuredClone(runState) as ChallengeRunState;
	const isStartingAtSpawn = order[0]?.kind === 'spawn';
	let rotationCount = 0;
	for (let step = 0; step < order.length; step += 1) {
		const [current, ...rest] = nextOrder;
		if (!current) break;
		nextOrder = [...rest, current];
		rotationCount += 1;
		if (current.kind === 'spawn') next.spawnCount = (next.spawnCount ?? 0) + 1;

		const nextEntry = nextOrder[0];
		if (!nextEntry || nextEntry.kind === 'spawn' || !hiddenTurnIds.has(nextEntry.turnId)) break;
	}
	next.generatedTurnOrder = nextOrder;
	// Completing Spawn makes it the limit, so the count restarts at that rotation.
	next.undoableRotations = (isStartingAtSpawn ? 0 : (next.undoableRotations ?? 0)) + rotationCount;
	return next;
}

/**
 * Undoes the last {@link advanceTurn} by rotating the generated order back: the last
 * entry moves to the front, followed by any hidden turns that were skipped. Stepping
 * back over the Spawn entry takes back one completed Spawn step. It never goes back
 * further than the rotations counted in `undoableRotations`.
 * @param runState Run state whose generated turn order should be rotated back.
 * @param hiddenTurnIds IDs of creature turns to rotate past when selecting the previous current entry.
 * @returns A new run state with the order rotated back and the remaining undoable rotations, or an unchanged copy when nothing can be undone.
 */
export function retreatTurn(
	runState: DeepReadonly<ChallengeRunState>,
	hiddenTurnIds: ReadonlySet<StableId> = new Set()
): ChallengeRunState {
	const order = runState.generatedTurnOrder;
	const next = structuredClone(runState) as ChallengeRunState;
	let remainingRotations = runState.undoableRotations ?? 0;
	if (!order || order.length === 0 || remainingRotations <= 0) return next;

	let nextOrder = structuredClone(order) as GeneratedTurnOrder;
	while (remainingRotations > 0) {
		const last = nextOrder.at(-1);
		if (!last) break;
		nextOrder = [last, ...nextOrder.slice(0, -1)];
		remainingRotations -= 1;
		if (last.kind === 'spawn') next.spawnCount = Math.max((next.spawnCount ?? 0) - 1, 0);

		if (last.kind === 'spawn' || !hiddenTurnIds.has(last.turnId)) break;
	}
	next.generatedTurnOrder = nextOrder;
	if (remainingRotations > 0) next.undoableRotations = remainingRotations;
	else delete next.undoableRotations;
	return next;
}
