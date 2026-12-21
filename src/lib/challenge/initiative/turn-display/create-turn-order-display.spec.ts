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
