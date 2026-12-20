import type { StableId } from '#lib/data';

/** Thrown when placement hooks cannot be resolved into a turn order. */
class TurnOrderError extends Error {
	/** IDs of the turns whose placement could not be resolved, in setup order. */
	readonly turnIds: StableId[];

	/**
	 * @param turnIds IDs of the turns whose placement could not be resolved.
	 */
	constructor(turnIds: readonly StableId[]) {
		super(`Cannot place turns: ${turnIds.join(', ')}`);
		this.name = 'TurnOrderError';
		this.turnIds = [...turnIds];
	}
}

export default TurnOrderError;
