import { LIBRARY_KEY, OBJECT_STORE_NAME } from './migrations';
import ChallengeLibraryStorageError from './challenge-library-storage-error';
import getStoredChallenges from './get-stored-challenges';
import openDatabase from './open-database';

async function writeStoredLibrary(
	value: unknown,
	indexedDbFactory: Readonly<IDBFactory>
): Promise<void> {
	const database = await openDatabase(indexedDbFactory);
	try {
		await new Promise<void>((resolve, reject) => {
			const transaction = database.transaction(OBJECT_STORE_NAME, 'readwrite');
			const store = transaction.objectStore(OBJECT_STORE_NAME);
			const key = store.getKey(LIBRARY_KEY);
			key.onsuccess = () => {
				if (key.result === undefined) {
					store.put(value, LIBRARY_KEY);
					return;
				}
				const current = store.get(LIBRARY_KEY);
				current.onsuccess = () => {
					try {
						getStoredChallenges(current.result);
					} catch (error) {
						reject(error);
						transaction.abort();
						return;
					}
					store.put(value, LIBRARY_KEY);
				};
				current.onerror = () =>
					reject(
						new ChallengeLibraryStorageError('Unable to read the challenge library.', current.error)
					);
			};
			key.onerror = () =>
				reject(
					new ChallengeLibraryStorageError('Unable to read the challenge library.', key.error)
				);
			transaction.oncomplete = () => resolve();
			transaction.onerror = () => {
				reject(
					new ChallengeLibraryStorageError(
						'Unable to save the challenge library.',
						transaction.error
					)
				);
			};
			transaction.onabort = () => {
				reject(
					new ChallengeLibraryStorageError(
						'Saving the challenge library was aborted.',
						transaction.error
					)
				);
			};
		});
	} finally {
		database.close();
	}
}

export default writeStoredLibrary;
