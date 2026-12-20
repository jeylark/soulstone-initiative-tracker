import type { UUID as Uuid } from 'node:crypto';

/** UUID used to identify a saved entity or reference in the challenge model. */

type StableId = Uuid;
export type { StableId as default };
