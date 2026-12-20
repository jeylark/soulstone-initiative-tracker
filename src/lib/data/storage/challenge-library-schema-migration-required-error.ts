/** An existing physical database schema must be upgraded before it can be used. */
class ChallengeLibrarySchemaMigrationRequiredError extends Error {
	/** Physical schema version found in IndexedDB. */
	readonly schemaVersion: number;

	/** @param schemaVersion Physical schema version found in IndexedDB. */
	constructor(schemaVersion: number) {
		super('The saved challenge library storage requires a schema upgrade.');
		this.name = 'ChallengeLibrarySchemaMigrationRequiredError';
		this.schemaVersion = schemaVersion;
	}
}

export default ChallengeLibrarySchemaMigrationRequiredError;
