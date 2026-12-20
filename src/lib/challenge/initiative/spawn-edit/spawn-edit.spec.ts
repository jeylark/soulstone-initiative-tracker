import { describe, expect, it } from 'vitest';
import { type Challenge, type ChallengeCreature, type StableId, type Turn } from '#lib/data';
import { createUuid } from '#lib/common';
import prepareSpawnEditRunState from './prepare-spawn-edit-run-state';

const factionId = createUuid();

function createCharacter(name: string, turn: Turn): ChallengeCreature {
	return {
		id: createUuid(),
		kind: 'character',
		name,
		factionId,
		isHidden: false,
		turns: [turn]
	};
}

function rolledTurn(): Turn {
	return { id: createUuid(), initiative: { kind: 'roll', mode: 'manual' } };
}

function createEditingChallenge(
	creatures: readonly ChallengeCreature[],
	runState: Partial<NonNullable<Challenge['runState']>> = {}
): Challenge {
	return {
		id: createUuid(),
		name: 'Spawn edit',
		createdAt: new Date(),
		updatedAt: new Date(),
		factions: [{ id: factionId, name: 'Heroes', color: 'sapphire' }],
		npcTypes: [],
		fairnessWeight: 0,
		isFinished: false,
		creatures: [...creatures],
		runState: {
			initiativeResults: {},
			generatedTurnOrder: [{ kind: 'spawn' }],
			spawnCount: 2,
			spawnEdit: {
				newCreatureIds: [],
				newNpcTypeIds: [],
				newTurnIds: [],
				lockedInitiativeTurnIds: []
			},
			...runState
		}
	};
}

function turnEntries(...turnIds: readonly StableId[]) {
	return turnIds.map((turnId) => ({ kind: 'turn' as const, turnId }));
}

describe('prepareSpawnEditRunState', () => {
	it('puts Spawn first and keeps editing active and the Spawn count', () => {
		const slow = rolledTurn();
		const fast = rolledTurn();
		const challenge = createEditingChallenge(
			[createCharacter('Aria', slow), createCharacter('Rook', fast)],
			{ initiativeResults: { [slow.id]: 4, [fast.id]: 15 } }
		);

		const result = prepareSpawnEditRunState(challenge);

		expect(result).toEqual({
			status: 'ready',
			isChanged: true,
			runState: {
				...challenge.runState,
				generatedTurnOrder: [{ kind: 'spawn' }, ...turnEntries(fast.id, slow.id)]
			}
		});
	});

	it('reports an order that already matches as unchanged', () => {
		const turn = rolledTurn();
		const challenge = createEditingChallenge([createCharacter('Aria', turn)], {
			initiativeResults: { [turn.id]: 4 },
			generatedTurnOrder: [{ kind: 'spawn' }, ...turnEntries(turn.id)]
		});

		expect(prepareSpawnEditRunState(challenge)).toMatchObject({
			status: 'ready',
			isChanged: false
		});
	});

	it('clears the rotations Previous turn could undo', () => {
		const turn = rolledTurn();
		const challenge = createEditingChallenge([createCharacter('Aria', turn)], {
			initiativeResults: { [turn.id]: 4 },
			generatedTurnOrder: [{ kind: 'spawn' }, ...turnEntries(turn.id)],
			undoableRotations: 2
		});

		const result = prepareSpawnEditRunState(challenge);

		expect(result.status).toBe('ready');
		if (result.status === 'ready') {
			expect(result.isChanged).toBe(true);
			expect(result.runState).not.toHaveProperty('undoableRotations');
		}
	});

	it('is blocked and names the turns that have no result yet', () => {
		const rolled = rolledTurn();
		const challenge = createEditingChallenge([createCharacter('Aria', rolled)]);

		expect(prepareSpawnEditRunState(challenge)).toEqual({
			status: 'blocked',
			issue: { status: 'missing-results', turnIds: [rolled.id] }
		});
	});

	it('is blocked while a same-faction tie is unresolved', () => {
		const first = rolledTurn();
		const second = rolledTurn();
		const challenge = createEditingChallenge(
			[createCharacter('Aria', first), createCharacter('Rook', second)],
			{ initiativeResults: { [first.id]: 9, [second.id]: 9 } }
		);

		expect(prepareSpawnEditRunState(challenge)).toEqual({
			status: 'blocked',
			issue: { status: 'unresolved-ties', groups: [[first.id, second.id]] }
		});
	});

	it('accepts a tied pair once the DM ordered it', () => {
		const first = rolledTurn();
		const second = rolledTurn();
		const challenge = createEditingChallenge(
			[createCharacter('Aria', first), createCharacter('Rook', second)],
			{
				initiativeResults: { [first.id]: 9, [second.id]: 9 },
				tieDecisions: [[second.id, first.id]]
			}
		);

		const result = prepareSpawnEditRunState(challenge);

		expect(result.status).toBe('ready');
		if (result.status === 'ready') {
			expect(result.runState.generatedTurnOrder).toEqual([
				{ kind: 'spawn' },
				...turnEntries(second.id, first.id)
			]);
		}
	});

	it('drops tie decisions that no longer match a tie', () => {
		const first = rolledTurn();
		const second = rolledTurn();
		const challenge = createEditingChallenge(
			[createCharacter('Aria', first), createCharacter('Rook', second)],
			{
				initiativeResults: { [first.id]: 9, [second.id]: 3 },
				tieDecisions: [[first.id, second.id]]
			}
		);

		const result = prepareSpawnEditRunState(challenge);

		expect(result.status).toBe('ready');
		if (result.status === 'ready') expect(result.runState.tieDecisions).toEqual([]);
	});

	it('is blocked without an issue list while the setup is invalid', () => {
		const turn = rolledTurn();
		const challenge = createEditingChallenge([createCharacter('', turn)], {
			initiativeResults: { [turn.id]: 4 }
		});

		expect(prepareSpawnEditRunState(challenge)).toEqual({ status: 'blocked' });
	});

	it('does nothing when the challenge is not being edited', () => {
		const turn = rolledTurn();
		const challenge = createEditingChallenge([createCharacter('Aria', turn)], {
			initiativeResults: { [turn.id]: 4 }
		});
		delete challenge.runState?.spawnEdit;

		expect(prepareSpawnEditRunState(challenge)).toEqual({ status: 'not-editing' });
	});

	it('does not change the challenge it reads', () => {
		const turn = rolledTurn();
		const challenge = createEditingChallenge([createCharacter('Aria', turn)], {
			initiativeResults: { [turn.id]: 4 }
		});
		const before = structuredClone(challenge);

		prepareSpawnEditRunState(challenge);

		expect(challenge).toEqual(before);
	});
});
