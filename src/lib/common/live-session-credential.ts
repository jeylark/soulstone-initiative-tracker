/** DM reconnect information kept separately from the saved challenge library. */
interface LiveSessionCredential {
	/** Challenge associated with the active session. */
	challengeId: string;
	/** Server identifier for the active session. */
	sessionId: string;
	/** Secret bearer token used only to resume DM access. */
	reconnectToken: string;
}

export default LiveSessionCredential;
