/** A saved library must be migrated before it can be used or replaced. */
class ChallengeLibraryMigrationRequiredError extends Error {
	/** Original saved library, including unreadable records. */
	readonly source: unknown;

	/** @param source Original legacy library. */
	constructor(source: unknown) {
		super('The saved challenge library requires migration.');
		this.name = 'ChallengeLibraryMigrationRequiredError';
		this.source = source;
	}
}

export default ChallengeLibraryMigrationRequiredError;
