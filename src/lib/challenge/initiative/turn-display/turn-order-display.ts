import type TurnOrderDisplayItem from './turn-order-display-item';

/** Renderable entries from a generated order and whether it contains unknown turn IDs. */
export default interface TurnOrderDisplay {
	/** Known turns and Spawn in generated order, retaining positions occupied by unknown IDs. */
	readonly items: readonly TurnOrderDisplayItem[];
	/** Whether any generated turn ID had no display metadata. */
	readonly hasUnknownTurnIds: boolean;
}
