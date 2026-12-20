import type StableId from './stable-id';
import type Turn from './turn';

/** A challenge creature representing a player character. */

export default interface CharacterCreature {
	/** Unique creature-instance identifier. */
	id: StableId;
	/** Discriminator identifying this as a character creature. */
	kind: 'character';
	/** Character's display name. */
	name: string;
	/** Optional number of d6 used when the app calculates this character's initiative. */
	initiativeStat?: number;
	/** ID of the faction this creature belongs to. */
	factionId: StableId;
	/** Whether this creature and all its turns are hidden from read-only viewers. */
	isHidden: boolean;
	/** Turns taken by this creature in the challenge. */
	turns: Turn[];
}
