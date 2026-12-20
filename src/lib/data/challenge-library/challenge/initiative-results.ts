import type StableId from './stable-id';

/** Rolled initiative values, keyed by turn ID; turns without a result are omitted. */

type InitiativeResults = Partial<Record<StableId, number>>;
export type { InitiativeResults as default };
