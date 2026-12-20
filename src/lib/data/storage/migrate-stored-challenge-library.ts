import { getChallengeFormat, migrateChallengeFormat } from '../challenge-library/migration';
import { LIBRARY_KEY, OBJECT_STORE_NAME } from './migrations';
import ChallengeLibraryStorageError from './challenge-library-storage-error';
import areStoredValuesEqual from './are-stored-values-equal';
import openDatabase from './open-database';
import recoverLibrary from './recover-library';

/**
 * Migrates a previously observed legacy library in one guarded transaction.
 * @param source Original library observed before the backup choice.
 * @param indexedDbFactory IndexedDB factory; defaults to the browser's global factory.
 * @returns A promise that resolves after the migrated library has been committed.
 * @throws If migration fails, storage changes concurrently, or the write fails.
 */
async function migrateStoredChallengeLibrary(
	source: unknown,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	if (getChallengeFormat(source) !== 'legacy') {
		throw new ChallengeLibraryStorageError('The saved library does not require migration.');
	}
	const migrated = migrateChallengeFormat(source);
	recoverLibrary(migrated);
	const database = await openDatabase(indexedDbFactory);
	try {
		await new Promise<void>((resolve, reject) => {
			const transaction = database.transaction(OBJECT_STORE_NAME, 'readwrite');
			const store = transaction.objectStore(OBJECT_STORE_NAME);
			const current = store.get(LIBRARY_KEY);
			current.onsuccess = () => {
				if (!areStoredValuesEqual(source, current.result)) {
					reject(
						new ChallengeLibraryStorageError(
							'The saved library changed or contains data that cannot be compared safely. Retry migration.'
						)
					);
					transaction.abort();
					return;
				}
				store.put(migrated, LIBRARY_KEY);
			};
			current.onerror = () =>
				reject(
					new ChallengeLibraryStorageError('Unable to read the challenge library.', current.error)
				);
			transaction.oncomplete = () => resolve();
			transaction.onerror = () =>
				reject(
					new ChallengeLibraryStorageError(
						'Unable to migrate the challenge library.',
						transaction.error
					)
				);
			transaction.onabort = () =>
				reject(
					new ChallengeLibraryStorageError(
						'Migrating the challenge library was aborted.',
						transaction.error
					)
				);
		});
	} finally {
		database.close();
	}
}

export default migrateStoredChallengeLibrary;
