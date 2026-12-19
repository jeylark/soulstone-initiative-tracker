import { type TurnOrderPreparation } from '#lib/challenge';
import type { ChallengeRunState } from '#lib/challenge';

/** Outcome of {@link prepareSpawnEditRunState}. */

type SpawnEditPreparation =
	| {
			/** The challenge is not in Spawn editing, so there is nothing to regenerate. */
			readonly status: 'not-editing';
	  }
	| {
			/** The order cannot be regenerated yet, so the saved order stays as it is. */
			readonly status: 'blocked';
			/** Missing results, unresolved ties, or invalid placement; absent when the setup is invalid. */
			readonly issue?: Exclude<TurnOrderPreparation, { readonly status: 'generated' }>;
	  }
	| {
			/** The challenge data is valid and the order can be regenerated. */
			readonly status: 'ready';
			/** Run state with the regenerated order, Spawn first, and Spawn editing still active. */
			readonly runState: ChallengeRunState;
			/** Whether the regenerated order or tie decisions differ from the saved run state. */
			readonly isChanged: boolean;
	  };
export type { SpawnEditPreparation as default };
