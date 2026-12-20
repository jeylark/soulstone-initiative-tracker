import { LIBRARY_KEY, OBJECT_STORE_NAME } from './migrations';
import ChallengeLibraryStorageError from './challenge-library-storage-error';

async function readStoredLibraryValueFromDatabase(
	database: IDBDatabase
): Promise<Readonly<{ hasValue: boolean; value: unknown }>> {
	return await new Promise((resolve, reject) => {
		const transaction = database.transaction(OBJECT_STORE_NAME, 'readonly');
		const objectStore = transaction.objectStore(OBJECT_STORE_NAME);
		let hasValue = false;
		let value: unknown;

		const keyRequest = objectStore.getKey(LIBRARY_KEY);
		keyRequest.onsuccess = () => {
			if (keyRequest.result === undefined) return;

			const valueRequest = objectStore.get(LIBRARY_KEY);
			valueRequest.onsuccess = () => {
				hasValue = true;
				value = valueRequest.result;
			};
			valueRequest.onerror = () => {
				reject(
					new ChallengeLibraryStorageError(
						'Unable to read the challenge library.',
						valueRequest.error
					)
				);
			};
		};
		keyRequest.onerror = () => {
			reject(
				new ChallengeLibraryStorageError('Unable to read the challenge library.', keyRequest.error)
			);
		};
		transaction.oncomplete = () => resolve({ hasValue, value });
		transaction.onerror = () => {
			reject(
				new ChallengeLibraryStorageError('Unable to read the challenge library.', transaction.error)
			);
		};
		transaction.onabort = () => {
			reject(
				new ChallengeLibraryStorageError(
					'Reading the challenge library was aborted.',
					transaction.error
				)
			);
		};
	});
}

export default readStoredLibraryValueFromDatabase;
