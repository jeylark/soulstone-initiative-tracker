/** A validation problem associated with a location in the supplied data. */

export default interface ValidationIssue {
	/** JSON-style path to the invalid value. */
	readonly path: string;
	/** Human-readable explanation of the problem. */
	readonly message: string;
}
