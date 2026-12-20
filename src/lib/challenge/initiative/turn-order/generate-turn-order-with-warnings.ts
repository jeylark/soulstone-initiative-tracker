import type {
	Challenge,
	GeneratedTurnOrder,
	GeneratedTurnOrderEntry,
	InitiativeResults,
	StableId
} from '#lib/data';
import type { DeepReadonly } from '#lib/common';
import type TieDecision from './tie-decision';
import type HookedTurn from './hooked-turn';
import TurnOrderError from './turn-order-error';
import pruneTieDecisions from './prune-tie-decisions';
import filterFactionTurns from './filter-faction-turns';

type FixedTurn = Extract<HookedTurn, { kind: 'fixed-position' }>;
type RelativeTurn = Extract<HookedTurn, { kind: 'relative-position' }>;

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

/**
 * Generates a turn order from a challenge's setup and collected initiative results.
 * The challenge's `fairnessWeight` balances faction distribution against initiative:
 * 0	Pure value-based merge
 * 1	Value has strong influence
 * 3	Balanced approach
 * 5	Stronger distribution fairness
 * 10+	Nearly proportional round-robin
 * @param challenge Challenge whose creature turns, placement rules and fairness weight define the order.
 * @param initiativeResults Initiative values collected for rolling turns.
 * @param tieDecisions Orders chosen by the DM for tied same-faction turns; tied turns without a decision keep setup order.
 * @returns Generated play order of turn entries followed by the Spawn entry.
 * @throws {TurnOrderError} If relative targets are missing, placements form a cycle, or sibling indices are invalid.
 */
function generateTurnOrderWithWarnings(
	challenge: DeepReadonly<Challenge>,
	initiativeResults: Readonly<InitiativeResults>,
	tieDecisions: readonly TieDecision[]
): { readonly order: GeneratedTurnOrder; readonly clampedTurnIds: readonly StableId[] } {
	const { fairnessWeight } = challenge;
	const tieRank = new Map<StableId, number>();
	for (const decision of pruneTieDecisions(challenge, initiativeResults, tieDecisions)) {
		decision.forEach((id, index) => tieRank.set(id, index));
	}
	const [turnsByFaction, hookedTurns] = filterFactionTurns(challenge, initiativeResults);
	const relativeTurns = hookedTurns.filter(
		(hook): hook is RelativeTurn => hook.kind === 'relative-position'
	);
	const invalidSiblingTurnIds = getInvalidSiblingTurnIds(relativeTurns);
	if (invalidSiblingTurnIds.length > 0) throw new TurnOrderError(invalidSiblingTurnIds);

	const totalInitiativeTurnCount = turnsByFaction
		.values()
		.reduce((sum, factionTurns) => sum + factionTurns.length, 0);
	const factions = [...turnsByFaction.values()].map((factionTurns) => {
		const totalFactionTurns = factionTurns.length;
		const remainingFactionTurns = factionTurns.toSorted(
			(a, b) => b.initiative - a.initiative || (tieRank.get(a.id) ?? 0) - (tieRank.get(b.id) ?? 0)
		);

		function takeNextTurn() {
			return remainingFactionTurns.shift();
		}
		function remainingTurnCount() {
			return remainingFactionTurns.length;
		}
		function hasRemainingTurns() {
			return remainingTurnCount() > 0;
		}
		function priority(position: number) {
			const remainingTurnCount = remainingFactionTurns.length;
			if (remainingTurnCount === 0) return -Infinity;

			const turnsTaken = totalFactionTurns - remainingTurnCount;
			const expectedTurnCount = (position * totalFactionTurns) / totalInitiativeTurnCount;
			const fairnessDeviation = turnsTaken - expectedTurnCount;
			const nextInitiative = remainingFactionTurns[0].initiative;

			return nextInitiative - fairnessWeight * fairnessDeviation;
		}

		return { totalTurns: totalFactionTurns, priority, takeNextTurn, hasRemainingTurns };
	});

	function hasRemainingTurns() {
		return factions.some((faction) => faction.hasRemainingTurns());
	}
	const initiativeTurns: StableId[] = [];
	const clampedTurnIds: StableId[] = [];
	while (hasRemainingTurns()) {
		const sortedTurnCount = initiativeTurns.length;
		const nextTurn = [
			...factions.map((faction) => ({
				priority: faction.priority(sortedTurnCount),
				takeTurn: faction.takeNextTurn
			}))
		]
			.sort(({ priority: priorityA }, { priority: priorityB }) => priorityB - priorityA)[0]
			.takeTurn();
		if (nextTurn === undefined) break;
		initiativeTurns.push(nextTurn.id);
	}

	const rootTurnIds = [...initiativeTurns];
	const fixedTurns = hookedTurns.filter(
		(hook): hook is FixedTurn => hook.kind === 'fixed-position'
	);
	for (const hook of fixedTurns) {
		const index = hook.from === 'top' ? hook.position - 1 : rootTurnIds.length - hook.position + 1;
		const clampedIndex = clamp(index, 0, rootTurnIds.length);
		if (clampedIndex !== index) clampedTurnIds.push(hook.id);
		rootTurnIds.splice(clampedIndex, 0, hook.id);
	}

	const unresolvedTurnIds = getUnresolvedRelativeTurnIds(relativeTurns, rootTurnIds);
	if (unresolvedTurnIds.length > 0) throw new TurnOrderError(unresolvedTurnIds);

	const hooksByTarget = new Map<StableId, { before: RelativeTurn[]; after: RelativeTurn[] }>();
	for (const hook of relativeTurns) {
		const group = hooksByTarget.get(hook.targetTurnId) ?? { before: [], after: [] };
		group[hook.relation].push(hook);
		hooksByTarget.set(hook.targetTurnId, group);
	}

	function orderedSiblings(siblings: readonly RelativeTurn[], relation: 'before' | 'after') {
		const ordered = [...siblings].sort((a, b) => (a.index ?? 1) - (b.index ?? 1));
		return relation === 'before' ? ordered.reverse() : ordered;
	}

	function expandTurn(turnId: StableId): StableId[] {
		const hooks = hooksByTarget.get(turnId);
		return [
			...(hooks ? orderedSiblings(hooks.before, 'before').flatMap(({ id }) => expandTurn(id)) : []),
			turnId,
			...(hooks ? orderedSiblings(hooks.after, 'after').flatMap(({ id }) => expandTurn(id)) : [])
		];
	}

	const orderedTurnIds = rootTurnIds.flatMap(expandTurn);

	return {
		order: [
			...orderedTurnIds.map((turnId): GeneratedTurnOrderEntry => ({ kind: 'turn', turnId })),
			{ kind: 'spawn' }
		],
		clampedTurnIds
	};
}

function getInvalidSiblingTurnIds(relativeTurns: readonly RelativeTurn[]): StableId[] {
	const groups = new Map<string, RelativeTurn[]>();
	for (const turn of relativeTurns) {
		const key = JSON.stringify([turn.targetTurnId, turn.relation]);
		const group = groups.get(key) ?? [];
		group.push(turn);
		groups.set(key, group);
	}

	const invalidTurnIds = new Set<StableId>();
	for (const group of groups.values()) {
		const indices = group.map(({ index }) => index);
		const validIndices = indices.filter(
			(index): index is number =>
				typeof index === 'number' && Number.isSafeInteger(index) && index > 0
		);
		if (validIndices.length !== group.length) {
			if (group.length > 1 || indices.some((index) => index !== undefined)) {
				group.forEach(({ id }) => invalidTurnIds.add(id));
			}
			continue;
		}
		if (group.length > 1) {
			const distinctIndices = new Set(validIndices);
			if (
				distinctIndices.size !== group.length ||
				Math.min(...validIndices) !== 1 ||
				Math.max(...validIndices) !== group.length
			) {
				group.forEach(({ id }) => invalidTurnIds.add(id));
			}
		}
	}
	return relativeTurns.filter(({ id }) => invalidTurnIds.has(id)).map(({ id }) => id);
}

function getUnresolvedRelativeTurnIds(
	relativeTurns: readonly RelativeTurn[],
	rootTurnIds: readonly StableId[]
): StableId[] {
	const relativeById = new Map(relativeTurns.map((turn) => [turn.id, turn]));
	const rootIds = new Set(rootTurnIds);
	const unresolvedTurnIds = new Set<StableId>();

	for (const turn of relativeTurns) {
		const path: StableId[] = [];
		const visited = new Set<StableId>();
		let current: RelativeTurn | undefined = turn;
		while (current) {
			if (visited.has(current.id)) {
				path.forEach((id) => unresolvedTurnIds.add(id));
				break;
			}
			visited.add(current.id);
			path.push(current.id);
			const target = relativeById.get(current.targetTurnId);
			if (target) {
				current = target;
				continue;
			}
			if (!rootIds.has(current.targetTurnId)) {
				path.forEach((id) => unresolvedTurnIds.add(id));
			}
			break;
		}
	}

	return relativeTurns.filter(({ id }) => unresolvedTurnIds.has(id)).map(({ id }) => id);
}

export default generateTurnOrderWithWarnings;
