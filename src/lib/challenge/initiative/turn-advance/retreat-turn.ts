import type { ChallengeRunState, GeneratedTurnOrder, StableId } from '#lib/data';
import type { DeepReadonly } from '#lib/common';

/**
 * Undoes the last {@link advanceTurn} by rotating the generated order back: the last
 * entry moves to the front, followed by any hidden turns that were skipped. Stepping
 * back over the Spawn entry takes back one completed Spawn step. It never goes back
 * further than the rotations counted in `undoableRotations`.
 * @param runState Run state whose generated turn order should be rotated back.
 * @param hiddenTurnIds IDs of creature turns to rotate past when selecting the previous current entry.
 * @returns A new run state with the order rotated back and the remaining undoable rotations, or an unchanged copy when nothing can be undone.
 */
export default function retreatTurn(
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
