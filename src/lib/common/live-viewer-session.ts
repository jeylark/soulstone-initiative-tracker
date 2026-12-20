import type { ViewerTurnOrderDisplayItem } from '#lib/challenge';
import type LiveSessionDescriptor from './live-session-descriptor';

/** Session details and visible turn order returned to a read-only viewer. */
interface LiveViewerSession {
	/** Public details for the active session. */
	session: LiveSessionDescriptor;
	/** Challenge title shown above the viewer's turn order. */
	challengeName: string;
	/** Visible turns and Spawn in generated order. */
	turnOrder: readonly ViewerTurnOrderDisplayItem[];
}

export default LiveViewerSession;
