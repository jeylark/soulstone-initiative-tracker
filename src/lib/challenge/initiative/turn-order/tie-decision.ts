import type StableId from '#lib/data/challenge-library/challenge/stable-id';

/** Ordered turn IDs chosen by the DM for one group of tied turns. */
type TieDecision = readonly StableId[];

export default TieDecision;
