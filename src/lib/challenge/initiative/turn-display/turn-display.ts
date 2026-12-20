import type { DeepReadonly } from '#lib/common';
import type { ChallengeCreature, Faction, Turn } from '#lib/data';

/** Display metadata associated with one configured challenge turn. */
export default interface TurnDisplay {
	/** Creature that owns the turn. */
	readonly creature: DeepReadonly<ChallengeCreature>;
	/** Faction assigned to the creature, or undefined if its faction is missing. */
	readonly faction: DeepReadonly<Faction> | undefined;
	/** Creature name without a turn number suffix. */
	readonly creatureName: string;
	/** Creature name, with a turn number when the creature has multiple turns. */
	readonly label: string;
	/** Initiative configuration for this creature turn. */
	readonly initiative: Readonly<Turn['initiative']>;
	/** Whether the creature's turns are hidden from read-only viewers. */
	readonly isHidden: boolean;
}
