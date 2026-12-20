import type TurnOrderTurnDisplayItem from './turn-order-turn-display-item';
import type TurnOrderSpawnDisplayItem from './turn-order-spawn-display-item';

/** Renderable entry in the generated order: a creature turn or the Spawn step. */
type TurnOrderDisplayItem = TurnOrderTurnDisplayItem | TurnOrderSpawnDisplayItem;
export type { TurnOrderDisplayItem as default };
