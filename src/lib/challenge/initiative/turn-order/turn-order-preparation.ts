import type { GeneratedTurnOrder, StableId } from '#lib/data';

/** Outcome of {@link prepareTurnOrder}. */
type TurnOrderPreparation =
	| {
			readonly status: 'generated';
			readonly order: GeneratedTurnOrder;
			readonly clampedTurnIds: readonly StableId[];
	  }
	| {
			readonly status: 'missing-results';
			readonly turnIds: readonly StableId[];
	  }
	| {
			readonly status: 'unresolved-ties';
			readonly groups: readonly (readonly StableId[])[];
	  }
	| {
			readonly status: 'placement-error';
			readonly turnIds: readonly StableId[];
	  };

export type { TurnOrderPreparation as default };
