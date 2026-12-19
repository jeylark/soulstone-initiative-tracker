import type { StableId } from '#lib/challenge';
import type TurnDisplay from './turn-display';

/** Display metadata and position for a creature turn in the generated order. */
export default interface TurnOrderTurnDisplayItem {
	/** Marks the item as a configured creature turn. */
	readonly kind: 'turn';
	/** Stable ID of the configured turn. */
	readonly turnId: StableId;
	/** One-based position in the original generated order. */
	readonly position: number;
	/** Creature and faction display metadata for the turn. */
	readonly display: TurnDisplay;
	/** Resolved numeric initiative, or undefined when a rolling result is missing. */
	readonly initiative: number | undefined;
}
