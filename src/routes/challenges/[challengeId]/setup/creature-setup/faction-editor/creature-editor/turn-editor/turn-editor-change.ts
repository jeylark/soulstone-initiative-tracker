import type { StableId } from '#lib/challenge';
import type InitiativeChoice from './initiative-choice';

/** A typed update emitted by one of the turn editor's controls. */
type TurnEditorChange =
	| {
			/** Discriminant selecting a replacement placement mode. */
			kind: 'choice';
			/** New placement mode selected in the editor. */
			choice: InitiativeChoice;
	  }
	| {
			/** Discriminant selecting a fixed-value update. */
			kind: 'static-value';
			/** New fixed initiative value. */
			value: number;
	  }
	| {
			/** Discriminant selecting a fixed-position update. */
			kind: 'fixed-position';
			/** New one-based position from the selected end. */
			position: number;
	  }
	| {
			/** Discriminant selecting a relative sibling-index update. */
			kind: 'relative-index';
			/** New one-based sibling index, or undefined when cleared. */
			index: number | undefined;
	  }
	| {
			/** Discriminant selecting a relative-placement target update. */
			kind: 'relative-target';
			/** Stable ID of the turn that determines this turn's position. */
			targetTurnId: StableId;
	  };

	  export type { TurnEditorChange as default };