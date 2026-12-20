import type TurnInitiative from './turn-initiative';
import type StableId from './stable-id';

/** A creature's individual turn and its initiative setup. */

export default interface Turn {
	/** Unique turn identifier, also used to associate initiative results. */
	id: StableId;
	/** How this turn is placed in the order. */
	initiative: TurnInitiative;
}
