import ChallengeLibraryStorageError from './challenge-library-storage-error';
import openDatabaseWithoutVersion from './open-database-without-version';
import readStoredLibraryValueFromDatabase from './read-stored-library-value-from-database';

async function readStoredChallengeLibraryForSchemaMigration(
	schemaVersion: number,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<unknown | undefined> {
	const { database, isNewDatabase } = await openDatabaseWithoutVersion(indexedDbFactory);
	try {
		if (isNewDatabase || database.version !== schemaVersion) {
			throw new ChallengeLibraryStorageError(
				'The challenge library schema changed before its backup. Retry the upgrade.'
			);
		}
		const storedLibrary = await readStoredLibraryValueFromDatabase(database);
		return storedLibrary.hasValue ? storedLibrary.value : undefined;
	} finally {
		database.close();
	}
}

export default readStoredChallengeLibraryForSchemaMigration;
