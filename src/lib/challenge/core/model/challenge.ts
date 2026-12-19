import type ChallengeRunState from './challenge-run-state';
import type Faction from './faction';
import type ChallengeCreature from './challenge-creature';
import type NpcType from './npc-type';
import type StableId from './stable-id';

/** Fairness weight of a new challenge. */
export const DEFAULT_FAIRNESS_WEIGHT = 3 as const;

/** Saved challenge setup and, when present, its resumable run state. */
export default interface Challenge {
	/** Unique challenge identifier. */
	id: StableId;
	/** Challenge's display name. */
	name: string;
	/** Date and time when the challenge was created or copied. */
	createdAt: Date;
	/** Date and time when the challenge was most recently modified. */
	updatedAt: Date;
	/** Factions available to creatures in this challenge. */
	factions: Faction[];
	/** NPC types available to NPC creatures in this challenge. */
	npcTypes: NpcType[];
	/** Non-negative weight balancing faction distribution against initiative when generating the turn order; 0 orders purely by initiative. */
	fairnessWeight: number;
	/** Whether the challenge has been finished. */
	isFinished: boolean;
	/** Character and NPC instances participating in this challenge. */
	creatures: ChallengeCreature[];
	/** Saved initiative results and generated order for resuming the challenge. */
	runState?: ChallengeRunState;
}
