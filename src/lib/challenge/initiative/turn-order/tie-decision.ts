import { type StableId } from '#lib/data';

/** Ordered turn IDs chosen by the DM for one group of tied turns. */
type TieDecision = readonly StableId[];

export type { TieDecision as default };
