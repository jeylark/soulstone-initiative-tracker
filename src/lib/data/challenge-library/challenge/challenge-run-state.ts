import type GeneratedTurnOrder from './generated-turn-order';
import type InitiativeResults from './initiative-results';
import type SpawnEditState from './spawn-edit-state';
import type StableId from './stable-id';

/** Saved progress from initiative collection and turn-order generation. */

export default interface ChallengeRunState {
	/** Initiative values already collected for turns configured to roll. */
	initiativeResults: InitiativeResults;
	/** Generated order of turns, when one has been created. */
	generatedTurnOrder?: GeneratedTurnOrder;
	/** Number of Spawn steps completed while running; absent means none. */
	spawnCount?: number;
	/** Rotations of the generated order that Previous turn can still undo; absent means none. */
	undoableRotations?: number;
	/** Orders chosen by the DM for groups of tied same-faction turns; each entry lists a group's turn IDs in play order. */
	tieDecisions?: StableId[][];
	/** Present only while Spawn editing is active; the generated order then starts with the Spawn step. */
	spawnEdit?: SpawnEditState;
}
