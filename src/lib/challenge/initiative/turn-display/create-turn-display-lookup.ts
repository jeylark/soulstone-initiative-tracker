import type { DeepReadonly } from '#lib/common';
import type { Challenge, StableId } from '#lib/data';
import type TurnDisplay from './turn-display';

/**
 * Creates display metadata for every configured turn in a challenge.
 * @param challenge Challenge whose creature, faction, and NPC type data defines the display metadata.
 * @returns Read-only lookup of turn display metadata keyed by turn ID.
 */
export default function createTurnDisplayLookup(
	challenge: DeepReadonly<Challenge>
): ReadonlyMap<StableId, TurnDisplay> {
	const lookup = new Map<StableId, TurnDisplay>();

	for (const creature of challenge.creatures) {
		let creatureName: string;
		if (creature.kind === 'character') {
			creatureName = creature.name;
		} else {
			const typeName =
				challenge.npcTypes.find((npcType) => npcType.id === creature.creatureTypeId)?.name ?? 'NPC';
			creatureName = `${typeName} ${creature.identifier}`.trim();
		}

		const faction = challenge.factions.find((item) => item.id === creature.factionId);
		for (const [index, turn] of creature.turns.entries()) {
			lookup.set(turn.id, {
				creature,
				faction,
				creatureName,
				label: creature.turns.length > 1 ? `${creatureName} - Turn ${index + 1}` : creatureName,
				initiative: turn.initiative,
				isHidden: creature.isHidden
			});
		}
	}

	return lookup;
}
