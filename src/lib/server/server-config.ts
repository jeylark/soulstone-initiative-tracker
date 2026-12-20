interface ServerConfig {
	readonly maxActiveSessions: number;
	readonly maxViewerConnectionsPerSession: number;
	readonly sessionInactivityTimeoutMs: number;
	readonly maxRetainedLogSizeBytes: number;
	readonly logDirectory: string;
}

export default ServerConfig;
