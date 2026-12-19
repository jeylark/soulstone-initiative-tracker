import type InitiativeRollMode from './initiative-roll-mode';
import type StableId from './stable-id';

/** Initiative rule that determines a turn's placement in the generated order. */

type TurnInitiative =
	| {
			/** Collect an initiative result for this turn. */
			kind: 'roll';
			/** Whether the app calculates the result or the DM enters it. */
			mode: InitiativeRollMode;
	  }
	| {
			/** Use a predetermined initiative value for this turn. */
			kind: 'static';
			/** Initiative value used to order the turn. */
			value: number;
	  }
	| {
			/** Place the turn at a fixed position after the initiative list is ordered. */
			kind: 'fixed-position';
			/** End of the ordered list from which the position is counted. */
			from: 'top' | 'bottom';
			/** One-based position from the selected end of the list. */
			position: number;
	  }
	| {
			/** Place the turn immediately before or after its target within a sibling group. */
			kind: 'relative-position';
			/** Whether this turn is placed before or after its target. */
			relation: 'before' | 'after';
			/** One-based order among hooks sharing this target and relation; index 1 is nearest the target. */
			index?: number;
			/** ID of the turn that determines this turn's relative placement. */
			targetTurnId: StableId;
	  };
export type { TurnInitiative as default };
