import { describe, expect, it } from 'vitest';
import {
	type Challenge,
	type ChallengeCreature,
	type InitiativeResults,
	type StableId,
	type Turn,
	type TurnInitiative
} from '#lib/data';
import { createUuid } from '#lib/common';
import {
	findInitiativeTies,
	discardTieDecisionsForTurn,
	findUnresolvedTies,
	generateTurnOrder,
	prepareTurnOrder,
	pruneTieDecisions
} from './turn-order';
import type { DeepReadonly } from '#lib/common';

function createTurn(initiative: Readonly<TurnInitiative>): Turn {
	return { id: createUuid(), initiative };
}

function createCreature(
	factionId: StableId,
	turns: readonly DeepReadonly<Turn>[]
): ChallengeCreature {
	return {
		id: createUuid(),
		kind: 'npc',
		creatureTypeId: createUuid(),
		identifier: 'A',
		factionId,
		isHidden: false,
		turns: [...turns]
	};
}

function createChallenge(
	creatures: readonly DeepReadonly<ChallengeCreature>[] = [],
	fairnessWeight = 0
): DeepReadonly<Challenge> {
	return {
		id: createUuid(),
		name: 'Turn order test',
		createdAt: new Date(),
		updatedAt: new Date(),
		factions: [],
		npcTypes: [],
		fairnessWeight,
		isFinished: false,
		creatures: [...creatures]
	};
}

function rolledTurn(): Turn {
	return createTurn({ kind: 'roll', mode: 'app' });
}

function staticTurn(value: number): Turn {
	return createTurn({ kind: 'static', value });
}

function order(
	creatures: readonly DeepReadonly<ChallengeCreature>[],
	results: Readonly<InitiativeResults> = {},
	fairnessWeight = 0
): StableId[] {
	return generateTurnOrder(createChallenge(creatures, fairnessWeight), results).flatMap((entry) =>
		entry.kind === 'turn' ? [entry.turnId] : []
	);
}

describe('generateTurnOrder', () => {
	it('ends the order with a Spawn entry after hooked turns', () => {
		const factionId = createUuid();
		const roll = createTurn({ kind: 'static', value: 5 });
		const bottom = createTurn({ kind: 'fixed-position', from: 'bottom', position: 1 });

		expect(
			generateTurnOrder(createChallenge([createCreature(factionId, [roll, bottom])], 0), {})
		).toEqual([
			{ kind: 'turn', turnId: roll.id },
			{ kind: 'turn', turnId: bottom.id },
			{ kind: 'spawn' }
		]);
		expect(generateTurnOrder(createChallenge([], 0), {})).toEqual([{ kind: 'spawn' }]);
	});

	it('returns an empty order when the challenge has no creatures or turns', () => {
		expect(order([])).toEqual([]);
		expect(order([createCreature(createUuid(), [])])).toEqual([]);
	});

	it('omits rolling turns without a result', () => {
		const factionId = createUuid();
		const missingResult = rolledTurn();
		const staticInitiative = staticTurn(4);

		expect(order([createCreature(factionId, [missingResult, staticInitiative])])).toEqual([
			staticInitiative.id
		]);
	});

	it('sorts rolling and static initiatives from highest to lowest', () => {
		const factionId = createUuid();
		const highRoll = rolledTurn();
		const lowRoll = rolledTurn();
		const staticInitiative = staticTurn(7);
		const results = { [highRoll.id]: 12, [lowRoll.id]: 3 };

		expect(
			order([createCreature(factionId, [lowRoll, staticInitiative, highRoll])], results)
		).toEqual([highRoll.id, staticInitiative.id, lowRoll.id]);
	});

	it('includes zero and negative initiative values in descending order', () => {
		const factionId = createUuid();
		const negative = staticTurn(-2);
		const zero = staticTurn(0);
		const positive = staticTurn(1);

		expect(order([createCreature(factionId, [negative, positive, zero])])).toEqual([
			positive.id,
			zero.id,
			negative.id
		]);
	});

	it('uses higher initiative first across factions when fairness weight is zero', () => {
		const factionA = createUuid();
		const factionB = createUuid();
		const turnA = staticTurn(10);
		const turnB = staticTurn(8);
		const turnC = staticTurn(9);

		expect(
			order([createCreature(factionA, [turnA, turnB]), createCreature(factionB, [turnC])])
		).toEqual([turnA.id, turnC.id, turnB.id]);
	});

	it('balances factions using the configured fairness weight', () => {
		const factionA = createUuid();
		const factionB = createUuid();
		const a1 = staticTurn(10);
		const a2 = staticTurn(9);
		const a3 = staticTurn(8);
		const b1 = staticTurn(7);

		expect(
			order(
				[
					createCreature(factionA, [a1, a2]),
					createCreature(factionA, [a3]),
					createCreature(factionB, [b1])
				],
				{},
				10
			)
		).toEqual([a1.id, b1.id, a2.id, a3.id]);
	});

	it('orders tied turns of one faction by creature and turn setup order', () => {
		const factionId = createUuid();
		const first = staticTurn(5);
		const second = staticTurn(5);
		const third = staticTurn(3);
		const fourth = staticTurn(5);

		expect(
			order([
				createCreature(factionId, [first, second, third]),
				createCreature(factionId, [fourth])
			])
		).toEqual([first.id, second.id, fourth.id, third.id]);
	});

	it('places fixed turns at one-based positions from the top and bottom', () => {
		const factionId = createUuid();
		const first = staticTurn(9);
		const second = staticTurn(8);
		const third = staticTurn(7);
		const atTop = createTurn({ kind: 'fixed-position', from: 'top', position: 1 });
		const atBottom = createTurn({ kind: 'fixed-position', from: 'bottom', position: 1 });

		expect(order([createCreature(factionId, [first, second, third, atTop, atBottom])])).toEqual([
			atTop.id,
			first.id,
			second.id,
			third.id,
			atBottom.id
		]);
	});

	it('clamps fixed positions beyond the list to the nearest available position', () => {
		const factionId = createUuid();
		const first = staticTurn(9);
		const second = staticTurn(8);
		const tooHigh = createTurn({ kind: 'fixed-position', from: 'top', position: 99 });
		const tooLow = createTurn({ kind: 'fixed-position', from: 'bottom', position: 99 });

		expect(order([createCreature(factionId, [first, second, tooHigh, tooLow])])).toEqual([
			tooLow.id,
			first.id,
			second.id,
			tooHigh.id
		]);
	});

	it('places singleton relative turns adjacent to their target', () => {
		const factionId = createUuid();
		const before = createTurn({
			kind: 'relative-position',
			relation: 'before',
			targetTurnId: createUuid()
		});
		const target = staticTurn(7);
		const after = createTurn({
			kind: 'relative-position',
			relation: 'after',
			targetTurnId: target.id
		});
		const beforeTarget = {
			...before,
			initiative: {
				kind: 'relative-position',
				relation: 'before',
				targetTurnId: target.id
			}
		} satisfies Turn;

		expect(order([createCreature(factionId, [beforeTarget, target, after])])).toEqual([
			beforeTarget.id,
			target.id,
			after.id
		]);
	});

	it('orders indexed siblings adjacent to their target on both sides across factions', () => {
		const targetFactionId = createUuid();
		const hookFactionId = createUuid();
		const target = staticTurn(8);
		const beforeNearest = createTurn({
			kind: 'relative-position',
			relation: 'before',
			index: 1,
			targetTurnId: target.id
		});
		const beforeFarthest = createTurn({
			kind: 'relative-position',
			relation: 'before',
			index: 2,
			targetTurnId: target.id
		});
		const afterNearest = createTurn({
			kind: 'relative-position',
			relation: 'after',
			index: 1,
			targetTurnId: target.id
		});
		const afterFarthest = createTurn({
			kind: 'relative-position',
			relation: 'after',
			index: 2,
			targetTurnId: target.id
		});

		expect(
			order([
				createCreature(targetFactionId, [target]),
				createCreature(hookFactionId, [afterFarthest, beforeNearest]),
				createCreature(createUuid(), [beforeFarthest, afterNearest])
			])
		).toEqual([beforeFarthest.id, beforeNearest.id, target.id, afterNearest.id, afterFarthest.id]);
	});

	it('resolves a relative turn whose target is another hooked turn', () => {
		const factionId = createUuid();
		const target = staticTurn(5);
		const middle = createTurn({
			kind: 'relative-position',
			relation: 'after',
			targetTurnId: target.id
		});
		const last = createTurn({
			kind: 'relative-position',
			relation: 'after',
			targetTurnId: middle.id
		});

		expect(order([createCreature(factionId, [last, target, middle])])).toEqual([
			target.id,
			middle.id,
			last.id
		]);
	});

	it('rejects cyclic relative placements and reports all unresolved turn IDs', () => {
		const factionId = createUuid();
		const first = createTurn({
			kind: 'relative-position',
			relation: 'after',
			targetTurnId: createUuid()
		});
		const second = createTurn({
			kind: 'relative-position',
			relation: 'after',
			targetTurnId: first.id
		});
		const firstWithCycle = {
			...first,
			initiative: {
				kind: 'relative-position',
				relation: 'after',
				targetTurnId: second.id
			}
		} satisfies Turn;

		expect(() => order([createCreature(factionId, [firstWithCycle, second])])).toThrow(
			expect.objectContaining({
				name: 'TurnOrderError',
				turnIds: [first.id, second.id]
			})
		);
	});

	it('keeps turns of hidden creatures in the generated order', () => {
		const factionId = createUuid();
		const visible = staticTurn(5);
		const hidden = staticTurn(8);
		const hiddenCreature = { ...createCreature(factionId, [hidden]), isHidden: true };

		expect(order([createCreature(factionId, [visible]), hiddenCreature])).toEqual([
			hidden.id,
			visible.id
		]);
	});

	it('merges more than two factions by value when fairness weight is zero', () => {
		const a1 = staticTurn(9);
		const a2 = staticTurn(3);
		const b1 = staticTurn(7);
		const c1 = staticTurn(8);
		const c2 = staticTurn(1);

		expect(
			order([
				createCreature(createUuid(), [a1, a2]),
				createCreature(createUuid(), [b1]),
				createCreature(createUuid(), [c1, c2])
			])
		).toEqual([a1.id, c1.id, b1.id, a2.id, c2.id]);
	});

	it('collects the turns of several creatures in the same faction', () => {
		const factionId = createUuid();
		const low = staticTurn(2);
		const high = staticTurn(6);
		const middle = staticTurn(4);

		expect(
			order([
				createCreature(factionId, [low, middle]),
				createCreature(factionId, []),
				createCreature(factionId, [high])
			])
		).toEqual([high.id, middle.id, low.id]);
	});

	it('does not change the order of rolled turns when regenerated with the same results', () => {
		const factionId = createUuid();
		const first = rolledTurn();
		const second = rolledTurn();
		const creatures = [createCreature(factionId, [first, second])];
		const results = { [first.id]: 4, [second.id]: 11 };

		expect(order(creatures, results)).toEqual(order(creatures, results));
	});

	it('does not mutate the challenge or the initiative results', () => {
		const factionId = createUuid();
		const roll = rolledTurn();
		const fixed = createTurn({ kind: 'fixed-position', from: 'top', position: 1 });
		const challenge = createChallenge([createCreature(factionId, [roll, staticTurn(3), fixed])]);
		const results = { [roll.id]: 5 };
		const challengeBefore = structuredClone(challenge);
		const resultsBefore = structuredClone(results);

		generateTurnOrder(challenge, results);

		expect(challenge).toEqual(challengeBefore);
		expect(results).toEqual(resultsBefore);
	});

	it('applies several fixed positions from the top in order', () => {
		const factionId = createUuid();
		const first = staticTurn(9);
		const second = staticTurn(8);
		const secondFromTop = createTurn({ kind: 'fixed-position', from: 'top', position: 1 });
		const thirdFromTop = createTurn({ kind: 'fixed-position', from: 'top', position: 2 });

		expect(
			order([createCreature(factionId, [first, second, secondFromTop, thirdFromTop])])
		).toEqual([secondFromTop.id, thirdFromTop.id, first.id, second.id]);
	});

	it('orders a list consisting only of fixed positions', () => {
		const factionId = createUuid();
		const top = createTurn({ kind: 'fixed-position', from: 'top', position: 1 });
		const bottom = createTurn({ kind: 'fixed-position', from: 'bottom', position: 1 });

		expect(order([createCreature(factionId, [top, bottom])])).toEqual([top.id, bottom.id]);
	});

	it('keeps relative hook subtrees attached to their target when unrelated turns are inserted', () => {
		const factionId = createUuid();
		const unrelatedHigh = staticTurn(10);
		const target = staticTurn(8);
		const unrelatedLow = staticTurn(6);
		const nearest = createTurn({
			kind: 'relative-position',
			relation: 'after',
			targetTurnId: target.id
		});
		const nested = createTurn({
			kind: 'relative-position',
			relation: 'after',
			targetTurnId: nearest.id
		});

		expect(
			order([createCreature(factionId, [unrelatedHigh, target, unrelatedLow, nearest, nested])])
		).toEqual([unrelatedHigh.id, target.id, nearest.id, nested.id, unrelatedLow.id]);
	});

	it('counts fixed positions by root turns, not by relative hooks in their groups', () => {
		const factionId = createUuid();
		const target = staticTurn(10);
		const other = staticTurn(8);
		const fixed = createTurn({ kind: 'fixed-position', from: 'top', position: 2 });
		const before = createTurn({
			kind: 'relative-position',
			relation: 'before',
			targetTurnId: target.id
		});

		expect(order([createCreature(factionId, [target, other, fixed, before])])).toEqual([
			before.id,
			target.id,
			fixed.id,
			other.id
		]);
	});

	it.each([
		{ caseName: 'missing', firstIndex: undefined, secondIndex: undefined },
		{ caseName: 'zero', firstIndex: 0, secondIndex: 2 },
		{ caseName: 'negative', firstIndex: -1, secondIndex: 2 },
		{ caseName: 'fractional', firstIndex: 1.5, secondIndex: 2 },
		{ caseName: 'duplicate', firstIndex: 1, secondIndex: 1 },
		{ caseName: 'gapped', firstIndex: 1, secondIndex: 3 }
	])('rejects $caseName sibling indices', ({ firstIndex, secondIndex }) => {
		const factionId = createUuid();
		const target = staticTurn(5);
		const first = createTurn({
			kind: 'relative-position',
			relation: 'after',
			...(firstIndex === undefined ? {} : { index: firstIndex }),
			targetTurnId: target.id
		});
		const second = createTurn({
			kind: 'relative-position',
			relation: 'after',
			...(secondIndex === undefined ? {} : { index: secondIndex }),
			targetTurnId: target.id
		});

		expect(() => order([createCreature(factionId, [target, first, second])])).toThrow(
			expect.objectContaining({
				name: 'TurnOrderError',
				turnIds: [first.id, second.id]
			})
		);
	});

	it('rejects a relative placement whose target is not in the challenge order', () => {
		const factionId = createUuid();
		const unresolved = createTurn({
			kind: 'relative-position',
			relation: 'before',
			targetTurnId: createUuid()
		});

		expect(() => order([createCreature(factionId, [unresolved])])).toThrow(
			expect.objectContaining({ name: 'TurnOrderError', turnIds: [unresolved.id] })
		);
	});
});

describe('prepareTurnOrder', () => {
	it('returns the generated order when every rolling turn has a result', () => {
		const factionId = createUuid();
		const low = rolledTurn();
		const high = rolledTurn();
		const challenge = createChallenge([createCreature(factionId, [low, high])]);

		expect(prepareTurnOrder(challenge, { [low.id]: 2, [high.id]: 9 })).toEqual({
			status: 'generated',
			order: [
				{ kind: 'turn', turnId: high.id },
				{ kind: 'turn', turnId: low.id },
				{ kind: 'spawn' }
			],
			clampedTurnIds: []
		});
	});

	it('reports fixed placement clamping without clamping relative hooks', () => {
		const factionId = createUuid();
		const target = staticTurn(3);
		const fixed = createTurn({ kind: 'fixed-position', from: 'top', position: 99 });
		const relative = createTurn({
			kind: 'relative-position',
			relation: 'after',
			targetTurnId: target.id
		});
		const challenge = createChallenge([createCreature(factionId, [target, fixed, relative])]);

		expect(prepareTurnOrder(challenge, {})).toMatchObject({
			status: 'generated',
			clampedTurnIds: [fixed.id]
		});
	});

	it('reports every rolling turn without a result in setup order', () => {
		const factionId = createUuid();
		const missingA = rolledTurn();
		const rolled = rolledTurn();
		const missingB = rolledTurn();
		const missingC = rolledTurn();
		const challenge = createChallenge([
			createCreature(factionId, [missingA, rolled, missingB]),
			createCreature(factionId, [staticTurn(3)]),
			createCreature(factionId, [missingC])
		]);

		expect(prepareTurnOrder(challenge, { [rolled.id]: 5 })).toEqual({
			status: 'missing-results',
			turnIds: [missingA.id, missingB.id, missingC.id]
		});
	});

	it('reports missing results before placement errors', () => {
		const factionId = createUuid();
		const missing = rolledTurn();
		const unresolved = createTurn({
			kind: 'relative-position',
			relation: 'before',
			targetTurnId: createUuid()
		});
		const challenge = createChallenge([createCreature(factionId, [missing, unresolved])]);

		expect(prepareTurnOrder(challenge, {})).toEqual({
			status: 'missing-results',
			turnIds: [missing.id]
		});
	});

	it('reports turns whose placement cannot be resolved', () => {
		const factionId = createUuid();
		const unresolved = createTurn({
			kind: 'relative-position',
			relation: 'before',
			targetTurnId: createUuid()
		});
		const challenge = createChallenge([createCreature(factionId, [unresolved])]);

		expect(prepareTurnOrder(challenge, {})).toEqual({
			status: 'placement-error',
			turnIds: [unresolved.id]
		});
	});
});

describe('initiative ties', () => {
	it('detects equal rolled and static initiatives within a faction', () => {
		const factionId = createUuid();
		const rolled = rolledTurn();
		const fixed = staticTurn(8);
		const other = staticTurn(3);
		const challenge = createChallenge([createCreature(factionId, [rolled, fixed, other])]);

		expect(findInitiativeTies(challenge, { [rolled.id]: 8 })).toEqual([[rolled.id, fixed.id]]);
	});

	it('ignores equal initiatives across factions, hooked turns and missing results', () => {
		const first = staticTurn(5);
		const second = staticTurn(5);
		const hooked = createTurn({ kind: 'fixed-position', from: 'top', position: 1 });
		const missing = rolledTurn();
		const challenge = createChallenge([
			createCreature(createUuid(), [first]),
			createCreature(createUuid(), [second, hooked, missing])
		]);

		expect(findInitiativeTies(challenge, {})).toEqual([]);
	});

	it('treats a decision with exactly the group members as resolving it', () => {
		const factionId = createUuid();
		const a = staticTurn(5);
		const b = staticTurn(5);
		const c = staticTurn(5);
		const challenge = createChallenge([createCreature(factionId, [a, b, c])]);

		expect(findUnresolvedTies(challenge, {}, [[a.id, b.id]])).toEqual([[a.id, b.id, c.id]]);
		expect(findUnresolvedTies(challenge, {}, [[c.id, a.id, b.id]])).toEqual([]);
	});

	it('blocks preparation until same-faction ties are decided, then follows the decision', () => {
		const factionId = createUuid();
		const a = staticTurn(5);
		const b = staticTurn(5);
		const challenge = createChallenge([createCreature(factionId, [a, b])]);

		expect(prepareTurnOrder(challenge, {})).toEqual({
			status: 'unresolved-ties',
			groups: [[a.id, b.id]]
		});
		expect(prepareTurnOrder(challenge, {}, [[b.id, a.id]])).toEqual({
			status: 'generated',
			order: [{ kind: 'turn', turnId: b.id }, { kind: 'turn', turnId: a.id }, { kind: 'spawn' }],
			clampedTurnIds: []
		});
	});

	it('leaves ties across factions to the fairness algorithm', () => {
		const a = staticTurn(5);
		const b = staticTurn(5);
		const challenge = createChallenge([
			createCreature(createUuid(), [a]),
			createCreature(createUuid(), [b])
		]);

		expect(prepareTurnOrder(challenge, {}).status).toBe('generated');
	});
});

describe('tie decision maintenance', () => {
	it('discards only the decisions containing the rerolled turn', () => {
		const [a, b, c, d] = [createUuid(), createUuid(), createUuid(), createUuid()];

		expect(
			discardTieDecisionsForTurn(
				[
					[a, b],
					[c, d]
				],
				a
			)
		).toEqual([[c, d]]);
	});

	it('prunes decisions that no longer match a current tie group', () => {
		const factionId = createUuid();
		const a = staticTurn(5);
		const b = staticTurn(5);
		const c = staticTurn(7);
		const challenge = createChallenge([createCreature(factionId, [a, b, c])]);

		expect(
			pruneTieDecisions(challenge, {}, [
				[b.id, a.id],
				[a.id, c.id]
			])
		).toEqual([[b.id, a.id]]);
	});
});

describe('generateTurnOrder with stale decisions', () => {
	it('ignores decisions that no longer match a tie group', () => {
		const factionId = createUuid();
		const a = staticTurn(5);
		const b = staticTurn(5);
		const c = staticTurn(1);
		const challenge = createChallenge([createCreature(factionId, [a, b, c])]);

		expect(
			generateTurnOrder(challenge, {}, [
				[b.id, a.id],
				[a.id, c.id]
			]).flatMap((entry) => (entry.kind === 'turn' ? [entry.turnId] : []))
		).toEqual([b.id, a.id, c.id]);
	});
});
