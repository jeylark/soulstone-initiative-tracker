import type { Challenge, InitiativeResults, StableId } from '#lib/data';
import type { DeepReadonly } from '#lib/common';
import type HookedTurn from './hooked-turn';

type InitiativeTurn = {
	readonly id: StableId;
	readonly initiative: number;
};

function filterFactionTurns(
	challenge: DeepReadonly<Challenge>,
	initiativeResults: Readonly<InitiativeResults>
): [Map<StableId, InitiativeTurn[]>, HookedTurn[]] {
	const turnsByFaction: Map<StableId, InitiativeTurn[]> = new Map();
	const hookedTurns: HookedTurn[] = [];

	for (const creature of challenge.creatures) {
		let factionTurns = turnsByFaction.get(creature.factionId);
		if (!factionTurns) {
			factionTurns = [];
			turnsByFaction.set(creature.factionId, factionTurns);
		}

		for (const turn of creature.turns) {
			if (turn.initiative.kind === 'roll') {
				const initiativeValue = initiativeResults[turn.id];
				if (initiativeValue === undefined) {
					continue;
				}
				factionTurns.push({ id: turn.id, initiative: initiativeValue });
			} else if (turn.initiative.kind === 'static') {
				factionTurns.push({ id: turn.id, initiative: turn.initiative.value });
			} else if (turn.initiative.kind === 'fixed-position') {
				hookedTurns.push({
					id: turn.id,
					kind: 'fixed-position',
					from: turn.initiative.from,
					position: turn.initiative.position
				});
			} else if (turn.initiative.kind === 'relative-position') {
				hookedTurns.push({
					id: turn.id,
					kind: 'relative-position',
					relation: turn.initiative.relation,
					...(turn.initiative.index === undefined ? {} : { index: turn.initiative.index }),
					targetTurnId: turn.initiative.targetTurnId
				});
			}
		}
	}

	return [turnsByFaction, hookedTurns];
}

export default filterFactionTurns;
