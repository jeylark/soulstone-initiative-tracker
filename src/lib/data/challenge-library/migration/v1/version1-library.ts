/** The version 1 library envelope; individual records may be unreadable. */
export default interface Version1Library {
	/** Numeric format marker used by the original library. */
	readonly formatVersion: 1;
	/** Original saved records in their stored order. */
	readonly challenges: readonly unknown[];
}
