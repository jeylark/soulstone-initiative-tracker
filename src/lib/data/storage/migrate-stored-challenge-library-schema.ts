import ChallengeLibraryStorageError from './challenge-library-storage-error';
import DATABASE_VERSION from './database-version';
import openVersionedDatabase from './open-versioned-database';

async function migrateStoredChallengeLibrarySchema(
	sourceVersion: number,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	if (sourceVersion <= 0 || sourceVersion >= DATABASE_VERSION) {
		throw new ChallengeLibraryStorageError('The saved library does not require a schema upgrade.');
	}
	const database = await openVersionedDatabase(
		indexedDbFactory,
		sourceVersion,
		DATABASE_VERSION,
		'Upgrading challenge library storage was blocked.'
	);
	database.close();
}

export default migrateStoredChallengeLibrarySchema;
