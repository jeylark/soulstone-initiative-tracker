/** Public session information returned to the DM interface. */
interface LiveSessionDescriptor {
	/** Server identifier for the active session. */
	id: string;
	/** Viewer code that read-only guests can use to join. */
	viewerCode: string;
}

export default LiveSessionDescriptor;
