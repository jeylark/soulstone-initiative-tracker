import type { DeepReadonly } from '#lib/common';
import type { GeneratedTurnOrder, InitiativeResults, StableId } from '#lib/data';
import type TurnOrderDisplay from './turn-order-display';
import type TurnOrderDisplayItem from './turn-order-display-item';
import type TurnDisplay from './turn-display';

/**
 * Filters an order to turns with display metadata while retaining saved positions.
 * @param generatedTurnOrder Entries in their persisted generated order.
 * @param displayLookup Display metadata keyed by configured turn ID.
 * @param initiativeResults Saved roll results keyed by configured turn ID.
 * @returns Known turn and Spawn display items, and whether any turn IDs were unknown.
 */
export default function createTurnOrderDisplay(
	generatedTurnOrder: DeepReadonly<GeneratedTurnOrder>,
	displayLookup: ReadonlyMap<StableId, TurnDisplay>,
	initiativeResults: Readonly<InitiativeResults> = {}
): TurnOrderDisplay {
	let hasUnknownTurnIds = false;
	const items = generatedTurnOrder.flatMap((entry, index): TurnOrderDisplayItem[] => {
		const position = index + 1;
		if (entry.kind === 'spawn') return [{ kind: 'spawn', position }];

		const display = displayLookup.get(entry.turnId);
		if (!display) {
			hasUnknownTurnIds = true;
			return [];
		}
		return [
			{
				kind: 'turn',
				turnId: entry.turnId,
				position,
				display,
				initiative:
					display.initiative.kind === 'static'
						? display.initiative.value
						: initiativeResults[entry.turnId]
			}
		];
	});

	return { items, hasUnknownTurnIds };
}
