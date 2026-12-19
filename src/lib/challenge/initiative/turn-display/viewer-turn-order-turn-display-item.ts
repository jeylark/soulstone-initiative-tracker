import type { StableId } from '#lib/challenge';
import type ViewerTurnDisplay from './viewer-turn-display';

/** Minimal display data for one viewer-visible turn. */
export default interface ViewerTurnOrderTurnDisplayItem {
	/** Marks the item as a configured creature turn. */
	readonly kind: 'turn';
	/** Stable ID used to keep the displayed list item stable. */
	readonly turnId: StableId;
	/** Display-only creature and faction metadata. */
	readonly display: ViewerTurnDisplay;
	/** Resolved numeric initiative, or undefined when a rolling result is missing. */
	readonly initiative: number | undefined;
}
