import ChallengeLibraryStorageError from './challenge-library-storage-error';
import ChallengeLibrarySchemaMigrationRequiredError from './challenge-library-schema-migration-required-error';
import DATABASE_VERSION from './database-version';
import openDatabaseWithoutVersion from './open-database-without-version';
import openVersionedDatabase from './open-versioned-database';

async function openDatabase(indexedDbFactory: Readonly<IDBFactory>): Promise<IDBDatabase> {
	const opened = await openDatabaseWithoutVersion(indexedDbFactory);
	const { database, isNewDatabase } = opened;
	if (database.version > DATABASE_VERSION) {
		database.close();
		throw new ChallengeLibraryStorageError(
			'Challenge library storage uses a newer schema. Use a compatible app version.'
		);
	}
	if (database.version === DATABASE_VERSION) {
		database.onversionchange = () => database.close();
		return database;
	}
	const sourceVersion = database.version;
	database.close();
	if (!isNewDatabase) throw new ChallengeLibrarySchemaMigrationRequiredError(sourceVersion);

	const upgradedDatabase = await openVersionedDatabase(
		indexedDbFactory,
		sourceVersion,
		DATABASE_VERSION,
		'Opening challenge library storage was blocked.'
	);
	upgradedDatabase.onversionchange = () => upgradedDatabase.close();
	return upgradedDatabase;
}

export default openDatabase;
