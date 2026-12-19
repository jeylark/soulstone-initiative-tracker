import type StableId from './stable-id';

/** Reusable NPC definition, including the stat used for app initiative rolls. */

export default interface NpcType {
	/** Unique NPC type identifier. */
	id: StableId;
	/** NPC type's display name. */
	name: string;
	/** Number of d6 rolled when the app calculates this NPC's initiative. */
	initiativeStat: number;
}
