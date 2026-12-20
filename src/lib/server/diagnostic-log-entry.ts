/** A safe, structured diagnostic event written to the server log. */
export default interface DiagnosticLogEntry {
	readonly severity: 'info' | 'warn' | 'error';
	readonly event: string;
	readonly source: string;
	readonly correlationId: string;
	readonly method?: string;
	readonly status?: number;
	readonly durationMs?: number;
	readonly error?: unknown;
}
