import type StableId from './stable-id';

/** Entry in the generated order for a configured creature turn. */

export default interface GeneratedTurnEntry {
	/** Marks the entry as a configured creature turn. */
	kind: 'turn';
	/** ID of the configured turn that takes this position. */
	turnId: StableId;
}
