import { migrateDatabaseSchema } from './migrations';
import ChallengeLibraryStorageError from './challenge-library-storage-error';
import DATABASE_NAME from './database-name';

async function openDatabaseWithoutVersion(
	indexedDbFactory: Readonly<IDBFactory>
): Promise<Readonly<{ database: IDBDatabase; isNewDatabase: boolean }>> {
	if (!indexedDbFactory) {
		return Promise.reject(new ChallengeLibraryStorageError('IndexedDB is not available.'));
	}

	return new Promise((resolve, reject) => {
		const request = indexedDbFactory.open(DATABASE_NAME);
		let isSettled = false;
		let isNewDatabase = false;
		let isBlocked = false;
		let migrationError: unknown;

		request.onupgradeneeded = (event) => {
			if (isBlocked) {
				request.transaction?.abort();
				return;
			}
			if (event.oldVersion === 0) {
				isNewDatabase = true;
				try {
					migrateDatabaseSchema(request.result, event.oldVersion, request.result.version);
				} catch (error) {
					migrationError = error;
					request.transaction?.abort();
				}
			}
		};
		request.onsuccess = () => {
			const database = request.result;
			if (isSettled) {
				database.close();
				return;
			}
			isSettled = true;
			resolve({ database, isNewDatabase });
		};
		request.onerror = () => {
			if (isSettled) return;
			isSettled = true;
			reject(
				migrationError ??
					new ChallengeLibraryStorageError(
						'Unable to open challenge library storage.',
						request.error
					)
			);
		};
		request.onblocked = () => {
			if (isSettled) return;
			isBlocked = true;
			isSettled = true;
			reject(new ChallengeLibraryStorageError('Opening challenge library storage was blocked.'));
		};
	});
}

export default openDatabaseWithoutVersion;
