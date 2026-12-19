/** Position of the Spawn step in the generated order. */
export default interface TurnOrderSpawnDisplayItem {
	/** Marks the item as the Spawn step. */
	readonly kind: 'spawn';
	/** One-based position in the original generated order. */
	readonly position: number;
}
