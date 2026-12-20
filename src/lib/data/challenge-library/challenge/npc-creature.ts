import type StableId from './stable-id';
import type Turn from './turn';

/** An NPC instance backed by a reusable NPC type. */

export default interface NpcCreature {
	/** Unique creature-instance identifier. */
	id: StableId;
	/** Discriminator identifying this as an NPC creature. */
	kind: 'npc';
	/** ID of the NPC type used by this creature. */
	creatureTypeId: StableId;
	/** Custom identifier distinguishing this NPC from others of the same type. */
	identifier: string;
	/** ID of the faction this creature belongs to. */
	factionId: StableId;
	/** Whether this creature and all its turns are hidden from read-only viewers. */
	isHidden: boolean;
	/** Turns taken by this creature in the challenge. */
	turns: Turn[];
}
