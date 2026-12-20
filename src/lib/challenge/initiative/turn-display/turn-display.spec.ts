import { describe, expect, it } from 'vitest';
import { type Challenge, type ChallengeCreature, type Turn } from '#lib/data';
import { createUuid } from '#lib/common';
import createTurnDisplayLookup from './create-turn-display-lookup';
import createTurnOrderDisplay from './create-turn-order-display';

function createTurn(initiative: Readonly<Turn['initiative']>): Turn {
	return { id: createUuid(), initiative };
}

function createChallenge(creatures: readonly ChallengeCreature[] = []): Challenge {
	const createdAt = new Date('2026-01-01T00:00:00.000Z');
	return {
		id: createUuid(),
		name: 'Turn display test',
		createdAt,
		updatedAt: createdAt,
		factions: [{ id: createUuid(), name: 'Players', color: 'sapphire' }],
		npcTypes: [{ id: createUuid(), name: 'Sentinel', initiativeStat: 2 }],
		fairnessWeight: 3,
		isFinished: false,
		creatures: [...creatures]
	};
}

describe('createTurnDisplayLookup', () => {
	it('resolves every turn with its creature, faction, full-list label, and hidden state', () => {
		const faction = { id: createUuid(), name: 'Players', color: 'sapphire' } as const;
		const npcFaction = { id: createUuid(), name: 'Enemies', color: 'vermilion' } as const;
		const characterFirstTurn = createTurn({ kind: 'static', value: 8 });
		const characterSecondTurn = createTurn({ kind: 'fixed-position', from: 'top', position: 1 });
		const npcTurn = createTurn({ kind: 'roll', mode: 'manual' });
		const character: ChallengeCreature = {
			id: createUuid(),
			kind: 'character',
			name: 'Aria',
			factionId: faction.id,
			isHidden: true,
			turns: [characterFirstTurn, characterSecondTurn]
		};
		const npcTypeId = createUuid();
		const npc: ChallengeCreature = {
			id: createUuid(),
			kind: 'npc',
			creatureTypeId: npcTypeId,
			identifier: 'B',
			factionId: npcFaction.id,
			isHidden: false,
			turns: [npcTurn]
		};
		const challenge = createChallenge([character, npc]);
		challenge.factions = [faction, npcFaction];
		challenge.npcTypes[0].id = npcTypeId;

		const lookup = createTurnDisplayLookup(challenge);

		expect(lookup.size).toBe(3);
		expect(lookup.get(characterFirstTurn.id)).toEqual({
			creature: character,
			faction,
			creatureName: 'Aria',
			label: 'Aria - Turn 1',
			initiative: { kind: 'static', value: 8 },
			isHidden: true
		});
		expect(lookup.get(characterSecondTurn.id)?.creatureName).toBe('Aria');
		expect(lookup.get(characterSecondTurn.id)?.label).toBe('Aria - Turn 2');
		expect(lookup.get(npcTurn.id)).toEqual({
			creature: npc,
			faction: npcFaction,
			creatureName: 'Sentinel B',
			label: 'Sentinel B',
			initiative: { kind: 'roll', mode: 'manual' },
			isHidden: false
		});
	});

	it('uses the creature name for characters and fallback names for missing NPC definitions', () => {
		const characterTurn = createTurn({ kind: 'roll', mode: 'manual' });
		const npcTurn = createTurn({ kind: 'static', value: 4 });
		const character: ChallengeCreature = {
			id: createUuid(),
			kind: 'character',
			name: 'Rook',
			factionId: createUuid(),
			isHidden: false,
			turns: [characterTurn]
		};
		const npc: ChallengeCreature = {
			id: createUuid(),
			kind: 'npc',
			creatureTypeId: createUuid(),
			identifier: 'C',
			factionId: createUuid(),
			isHidden: true,
			turns: [npcTurn]
		};
		const lookup = createTurnDisplayLookup(createChallenge([character, npc]));

		expect(lookup.get(characterTurn.id)?.label).toBe('Rook');
		expect(lookup.get(npcTurn.id)?.label).toBe('NPC C');
		expect(lookup.get(characterTurn.id)?.faction).toBeUndefined();
		expect(lookup.get(npcTurn.id)?.isHidden).toBe(true);
	});
});

describe('createTurnOrderDisplay', () => {
	it('filters unknown turn IDs while retaining their positions and keeps Spawn', () => {
		const turn = createTurn({ kind: 'static', value: 8 });
		const creature: ChallengeCreature = {
			id: createUuid(),
			kind: 'character',
			name: 'Aria',
			factionId: createUuid(),
			isHidden: false,
			turns: [turn]
		};
		const challenge = createChallenge([creature]);
		const lookup = createTurnDisplayLookup(challenge);
		const unknownTurnId = createUuid();

		const orderDisplay = createTurnOrderDisplay(
			[
				{ kind: 'turn', turnId: unknownTurnId },
				{ kind: 'turn', turnId: turn.id },
				{ kind: 'spawn' }
			],
			lookup
		);

		expect(orderDisplay).toEqual({
			items: [
				{
					kind: 'turn',
					turnId: turn.id,
					position: 2,
					display: lookup.get(turn.id),
					initiative: 8
				},
				{ kind: 'spawn', position: 3 }
			],
			hasUnknownTurnIds: true
		});
	});

	it('resolves saved roll results and static initiatives without fabricating missing values', () => {
		const manualTurn = createTurn({ kind: 'roll', mode: 'manual' });
		const appTurn = createTurn({ kind: 'roll', mode: 'app' });
		const staticTurn = createTurn({ kind: 'static', value: 4 });
		const missingTurn = createTurn({ kind: 'roll', mode: 'manual' });
		const creature: ChallengeCreature = {
			id: createUuid(),
			kind: 'character',
			name: 'Aria',
			factionId: createUuid(),
			isHidden: false,
			turns: [manualTurn, appTurn, staticTurn, missingTurn]
		};
		const lookup = createTurnDisplayLookup(createChallenge([creature]));

		const orderDisplay = createTurnOrderDisplay(
			[
				{ kind: 'turn', turnId: manualTurn.id },
				{ kind: 'turn', turnId: appTurn.id },
				{ kind: 'turn', turnId: staticTurn.id },
				{ kind: 'turn', turnId: missingTurn.id },
				{ kind: 'spawn' }
			],
			lookup,
			{ [manualTurn.id]: 0, [appTurn.id]: 16 }
		);

		expect(
			orderDisplay.items.map((item) => (item.kind === 'turn' ? item.initiative : 'spawn'))
		).toEqual([0, 16, 4, undefined, 'spawn']);
	});
});
