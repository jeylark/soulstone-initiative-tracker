import type GeneratedSpawnEntry from './generated-spawn-entry';
import type GeneratedTurnEntry from './generated-turn-entry';

/** One position in the generated play order: a creature turn or the Spawn step. */

type GeneratedTurnOrderEntry = GeneratedTurnEntry | GeneratedSpawnEntry;
export type { GeneratedTurnOrderEntry as default };
