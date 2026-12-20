import type GeneratedTurnOrderEntry from './generated-turn-order-entry';

/** Entries in play order, where the first entry is the current turn; Spawn is last when freshly generated and rotates as turns advance. */

type GeneratedTurnOrder = GeneratedTurnOrderEntry[];
export type { GeneratedTurnOrder as default };
