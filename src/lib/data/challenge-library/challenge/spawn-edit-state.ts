import type StableId from './stable-id';

/** Saved permissions for an explicit, unfinished edit of the challenge at a Spawn step. */

export default interface SpawnEditState {
	/** IDs of creatures added during this edit, which may still be configured. */
	newCreatureIds: StableId[];
	/** IDs of NPC types added during this edit, which may still be configured. */
	newNpcTypeIds: StableId[];
	/** IDs of turns added during this edit, including a new creature's automatic first turn. */
	newTurnIds: StableId[];
	/** IDs of turns whose initiative results existed when editing began, and so stay locked. */
	lockedInitiativeTurnIds: StableId[];
}
