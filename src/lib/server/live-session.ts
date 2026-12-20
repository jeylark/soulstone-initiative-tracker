import type { ViewerTurnOrderDisplayItem } from '../challenge';

/** Minimal snapshot needed to render the read-only viewer. */
interface LiveSession {
	/** Unique identifier used to end the session. */
	id: string;
	/** Code viewers can use to find this session. */
	viewerCode: string;
	/** Challenge title shown above the viewer's turn order. */
	challengeName: string;
	/** Visible turn cards and Spawn entry; challenge data is not retained. */
	turnOrder: readonly ViewerTurnOrderDisplayItem[];
}

export default LiveSession;
