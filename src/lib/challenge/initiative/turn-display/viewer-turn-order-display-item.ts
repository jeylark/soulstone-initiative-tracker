import type ViewerTurnOrderTurnDisplayItem from './viewer-turn-order-turn-display-item';
import type ViewerTurnOrderSpawnDisplayItem from './viewer-turn-order-spawn-display-item';

/** Minimal viewer-visible turn or Spawn entry. */
type ViewerTurnOrderDisplayItem = ViewerTurnOrderTurnDisplayItem | ViewerTurnOrderSpawnDisplayItem;
export type { ViewerTurnOrderDisplayItem as default };
