import { describe, expect, it } from 'vitest';
import { type ChallengeRunState, type StableId } from '#lib/data';
import { advanceTurn, retreatTurn } from '#lib/challenge';

const a = '00000000-0000-4000-8000-000000000001' as StableId;
const b = '00000000-0000-4000-8000-000000000002' as StableId;
const c = '00000000-0000-4000-8000-000000000003' as StableId;

describe('advanceTurn', () => {
	it('moves the first entry to the end without counting a spawn', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			generatedTurnOrder: [
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b },
				{ kind: 'spawn' }
			]
		};

		expect(advanceTurn(runState)).toEqual({
			initiativeResults: {},
			undoableRotations: 1,
			generatedTurnOrder: [
				{ kind: 'turn', turnId: b },
				{ kind: 'spawn' },
				{ kind: 'turn', turnId: a }
			]
		});
	});

	it('increments the spawn count when the spawn entry is advanced', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			spawnCount: 2,
			generatedTurnOrder: [{ kind: 'spawn' }, { kind: 'turn', turnId: a }]
		};

		const next = advanceTurn(runState);

		expect(next.spawnCount).toBe(3);
		expect(next.generatedTurnOrder).toEqual([{ kind: 'turn', turnId: a }, { kind: 'spawn' }]);
	});

	it('skips consecutive hidden turns without removing or reordering them', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			generatedTurnOrder: [
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b },
				{ kind: 'turn', turnId: c },
				{ kind: 'spawn' }
			]
		};

		expect(advanceTurn(runState, new Set([b, c]))).toEqual({
			initiativeResults: {},
			undoableRotations: 3,
			generatedTurnOrder: [
				{ kind: 'spawn' },
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b },
				{ kind: 'turn', turnId: c }
			]
		});
	});

	it('moves away from a hidden current turn and stops at the next visible turn', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			generatedTurnOrder: [
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b },
				{ kind: 'turn', turnId: c },
				{ kind: 'spawn' }
			]
		};

		expect(advanceTurn(runState, new Set([a, b]))).toEqual({
			initiativeResults: {},
			undoableRotations: 2,
			generatedTurnOrder: [
				{ kind: 'turn', turnId: c },
				{ kind: 'spawn' },
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b }
			]
		});
	});

	it('stops at Spawn before counting it as completed', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			generatedTurnOrder: [
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b },
				{ kind: 'spawn' }
			]
		};

		const next = advanceTurn(runState, new Set([b]));

		expect(next.spawnCount).toBeUndefined();
		expect(next.generatedTurnOrder).toEqual([
			{ kind: 'spawn' },
			{ kind: 'turn', turnId: a },
			{ kind: 'turn', turnId: b }
		]);
	});

	it('starts counting from zero and does not mutate its input', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			generatedTurnOrder: [{ kind: 'spawn' }]
		};

		expect(advanceTurn(runState).spawnCount).toBe(1);
		expect(runState.spawnCount).toBeUndefined();
		expect(runState.generatedTurnOrder).toEqual([{ kind: 'spawn' }]);
	});

	it('returns the run state unchanged when there is no generated order', () => {
		expect(advanceTurn({ initiativeResults: {} })).toEqual({ initiativeResults: {} });
	});

	it('adds the rotations of each step to the undoable count', () => {
		const first = advanceTurn({
			initiativeResults: {},
			generatedTurnOrder: [
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b },
				{ kind: 'spawn' }
			]
		});

		expect(advanceTurn(first).undoableRotations).toBe(2);
	});

	it('restarts the undoable count at the rotation that completes Spawn', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			undoableRotations: 2,
			generatedTurnOrder: [{ kind: 'spawn' }, { kind: 'turn', turnId: a }]
		};

		expect(advanceTurn(runState).undoableRotations).toBe(1);
	});

	it('counts the hidden turns skipped after the Spawn that is completed', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			undoableRotations: 5,
			generatedTurnOrder: [
				{ kind: 'spawn' },
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b },
				{ kind: 'turn', turnId: c }
			]
		};

		const next = advanceTurn(runState, new Set([a, b]));

		expect(next.spawnCount).toBe(1);
		expect(next.undoableRotations).toBe(3);
		expect(next.generatedTurnOrder).toEqual([
			{ kind: 'turn', turnId: c },
			{ kind: 'spawn' },
			{ kind: 'turn', turnId: a },
			{ kind: 'turn', turnId: b }
		]);
		expect(retreatTurn(next, new Set([a, b]))).toEqual({
			initiativeResults: {},
			spawnCount: 0,
			generatedTurnOrder: runState.generatedTurnOrder
		});
	});
});

describe('retreatTurn', () => {
	const start: ChallengeRunState = {
		initiativeResults: {},
		generatedTurnOrder: [
			{ kind: 'turn', turnId: a },
			{ kind: 'turn', turnId: b },
			{ kind: 'spawn' }
		]
	};

	it('restores the order and Spawn count after one Next turn', () => {
		expect(retreatTurn(advanceTurn(start))).toEqual(start);
	});

	it('undoes several steps in reverse order', () => {
		const once = advanceTurn(start);
		const twice = advanceTurn(once);

		expect(retreatTurn(twice)).toEqual(once);
		expect(retreatTurn(retreatTurn(twice))).toEqual(start);
	});

	it('steps back onto a completed Spawn, decrements the count, and stops there', () => {
		const atSpawn: ChallengeRunState = {
			initiativeResults: {},
			spawnCount: 2,
			generatedTurnOrder: [{ kind: 'spawn' }, { kind: 'turn', turnId: a }]
		};
		const afterSpawn = advanceTurn(atSpawn);

		const back = retreatTurn(afterSpawn);

		expect(back).toEqual(atSpawn);
		expect(retreatTurn(back)).toEqual(back);
	});

	it('does not go back past the last completed Spawn after later steps', () => {
		let state = advanceTurn({
			initiativeResults: {},
			generatedTurnOrder: [
				{ kind: 'spawn' },
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b }
			]
		});
		const afterSpawn = state;
		state = advanceTurn(state);

		expect(retreatTurn(state)).toEqual(afterSpawn);
		const atSpawn = retreatTurn(retreatTurn(state));
		expect(atSpawn.generatedTurnOrder?.[0]).toEqual({ kind: 'spawn' });
		expect(atSpawn.spawnCount ?? 0).toBe(0);
		expect(retreatTurn(atSpawn)).toEqual(atSpawn);
	});

	it('steps back from a reached but uncompleted Spawn to the last turn of the round', () => {
		const once = advanceTurn(start);
		const reachedSpawn = advanceTurn(once);
		expect(reachedSpawn.generatedTurnOrder?.[0]).toEqual({ kind: 'spawn' });
		expect(reachedSpawn.spawnCount).toBeUndefined();

		const back = retreatTurn(reachedSpawn);

		expect(back.generatedTurnOrder).toEqual(once.generatedTurnOrder);
	});

	it('does nothing at the starting position', () => {
		expect(retreatTurn(start)).toEqual(start);
		expect(retreatTurn({ ...start, undoableRotations: 0 }).generatedTurnOrder).toEqual(
			start.generatedTurnOrder
		);
	});

	it('skips hidden turns the same way Next turn does', () => {
		const hidden = new Set([b]);
		const advanced = advanceTurn(start, hidden);
		expect(advanced.generatedTurnOrder?.[0]).toEqual({ kind: 'spawn' });

		expect(retreatTurn(advanced, hidden)).toEqual(start);
	});

	it('never steps past the limit while skipping hidden turns', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			undoableRotations: 1,
			generatedTurnOrder: [
				{ kind: 'spawn' },
				{ kind: 'turn', turnId: a },
				{ kind: 'turn', turnId: b }
			]
		};

		const back = retreatTurn(runState, new Set([b, a]));

		expect(back.generatedTurnOrder).toEqual([
			{ kind: 'turn', turnId: b },
			{ kind: 'spawn' },
			{ kind: 'turn', turnId: a }
		]);
		expect(back.undoableRotations ?? 0).toBe(0);
	});

	it('never lowers the Spawn count below zero and does not mutate its input', () => {
		const runState: ChallengeRunState = {
			initiativeResults: {},
			undoableRotations: 1,
			generatedTurnOrder: [{ kind: 'turn', turnId: a }, { kind: 'spawn' }]
		};
		const before = structuredClone(runState);

		const back = retreatTurn(runState);

		expect(back.spawnCount ?? 0).toBe(0);
		expect(runState).toEqual(before);
	});

	it('returns the run state unchanged when there is no generated order', () => {
		expect(retreatTurn({ initiativeResults: {} })).toEqual({ initiativeResults: {} });
	});
});
