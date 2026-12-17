/** The version 1 library envelope; individual records may be unreadable. */
export interface Version1Library {
	/** Numeric format marker used by the original library. */
	readonly formatVersion: 1;
	/** Original saved records in their stored order. */
	readonly challenges: readonly unknown[];
}

/**
 * Changes a version 1 envelope to the first string-based format.
 * @param value Untrusted original library data.
 * @returns A detached copy with its format marker updated.
 * @throws If the source envelope is not a version 1 library.
 */
export function migrateVersion1(value: unknown): Record<string, unknown> {
	if (
		typeof value !== 'object' ||
		value === null ||
		Array.isArray(value) ||
		!('formatVersion' in value) ||
		value.formatVersion !== 1 ||
		!('challenges' in value) ||
		!Array.isArray(value.challenges)
	) {
		throw new Error('Expected a version 1 challenge library with a challenges array.');
	}

	return { ...structuredClone(value), formatVersion: '0.1.1' };
}
