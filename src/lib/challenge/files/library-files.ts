import {
	downloadChallengeLibraryJson,
	downloadLegacyChallengeLibraryJson,
	downloadStoredChallengeLibraryJson
} from './json-files';
import {
	ChallengeLibraryMigrationRequiredError,
	ChallengeLibrarySchemaMigrationRequiredError,
	loadChallengeLibrary,
	loadChallengeLibraryWithDiagnostics,
	migrateStoredChallengeLibrary,
	migrateStoredChallengeLibrarySchema,
	readStoredChallengeLibraryForSchemaMigration,
	type ChallengeLibraryLoadResult
} from '../storage/storage';

/**
 * Downloads an uncompressed JSON backup of the complete current IndexedDB library.
 * @param indexedDbFactory IndexedDB factory to read from; defaults to the browser's global factory.
 * @returns A promise that resolves after the library has been read and the download initiated.
 * @throws If the stored library cannot be read or the browser cannot download the backup.
 */
export async function backupChallengeLibraryToJsonFile(
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	await downloadChallengeLibraryJson(await loadChallengeLibrary(indexedDbFactory));
}

/**
 * Loads a saved library, offering a backup before migrating an older version.
 * @param chooseBackup Asks whether to download the original before migration.
 * @param indexedDbFactory IndexedDB factory; defaults to the browser's global factory.
 * @returns The recovered current-format library and unreadable-record diagnostics.
 * @throws If backup, migration, or loading fails; the caller can offer a retry.
 */
export async function loadChallengeLibraryWithMigration(
	chooseBackup: () => Promise<boolean>,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<ChallengeLibraryLoadResult> {
	let hasAnsweredBackup = false;
	let hasBackupConsent = false;
	let hasCreatedBackup = false;
	for (;;) {
		try {
			return await loadChallengeLibraryWithDiagnostics(indexedDbFactory);
		} catch (error) {
			if (error instanceof ChallengeLibrarySchemaMigrationRequiredError) {
				const source = await readStoredChallengeLibraryForSchemaMigration(
					error.schemaVersion,
					indexedDbFactory
				);
				if (!hasAnsweredBackup) {
					hasBackupConsent = await chooseBackup();
					hasAnsweredBackup = true;
				}
				if (hasBackupConsent && source !== undefined) {
					await downloadStoredChallengeLibraryJson(source);
					hasCreatedBackup = true;
				}
				await migrateStoredChallengeLibrarySchema(error.schemaVersion, indexedDbFactory);
				continue;
			}
			if (!(error instanceof ChallengeLibraryMigrationRequiredError)) throw error;
			if (!hasAnsweredBackup) {
				hasBackupConsent = await chooseBackup();
				hasAnsweredBackup = true;
			}
			if (hasBackupConsent && !hasCreatedBackup) {
				await downloadLegacyChallengeLibraryJson(error.source);
				hasCreatedBackup = true;
			}
			await migrateStoredChallengeLibrary(error.source, indexedDbFactory);
		}
	}
}
