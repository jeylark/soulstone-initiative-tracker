export const TARGET_SCHEMA_VERSION = 2;

/** Advances the version 1 schema to version 2 without changing its layout. */
export function migrateVersion1ToVersion2(): void {
	// This proof-of-concept migration intentionally makes no schema changes.
}
