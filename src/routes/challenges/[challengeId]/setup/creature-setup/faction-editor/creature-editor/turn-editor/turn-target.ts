import type { StableId } from '#lib/challenge';

/** A turn available as a target for relative placement. */
export default interface TurnTarget {
	/** Stable ID used to refer to the target turn. */
	id: StableId;
	/** Human-readable target name shown in the selector. */
	name: string;
}
