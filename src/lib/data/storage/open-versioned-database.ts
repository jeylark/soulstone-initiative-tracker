import { migrateDatabaseSchema } from './migrations';
import ChallengeLibraryStorageError from './challenge-library-storage-error';
import DATABASE_NAME from './database-name';

function openVersionedDatabase(
	indexedDbFactory: Readonly<IDBFactory>,
	sourceVersion: number,
	targetVersion: number,
	blockedMessage: string
): Promise<IDBDatabase> {
	if (!indexedDbFactory) {
		return Promise.reject(new ChallengeLibraryStorageError('IndexedDB is not available.'));
	}

	return new Promise((resolve, reject) => {
		const request = indexedDbFactory.open(DATABASE_NAME, targetVersion);
		let isSettled = false;
		let isBlocked = false;
		let migrationError: unknown;

		request.onupgradeneeded = (event) => {
			if (isBlocked) {
				request.transaction?.abort();
				return;
			}
			if (event.oldVersion !== sourceVersion) {
				migrationError = new ChallengeLibraryStorageError(
					'The challenge library schema changed before migration. Retry the upgrade.'
				);
				request.transaction?.abort();
				return;
			}
			try {
				migrateDatabaseSchema(request.result, event.oldVersion, targetVersion);
			} catch (error) {
				migrationError = error;
				request.transaction?.abort();
			}
		};
		request.onsuccess = () => {
			const database = request.result;
			if (isSettled) {
				database.close();
				return;
			}
			isSettled = true;
			if (database.version !== targetVersion) {
				database.close();
				reject(
					new ChallengeLibraryStorageError(
						'The challenge library schema changed before migration. Retry the upgrade.'
					)
				);
				return;
			}
			resolve(database);
		};
		request.onerror = () => {
			if (isSettled) return;
			isSettled = true;
			reject(
				migrationError ??
					new ChallengeLibraryStorageError(
						'Unable to upgrade challenge library storage.',
						request.error
					)
			);
		};
		request.onblocked = () => {
			if (isSettled) return;
			isBlocked = true;
			isSettled = true;
			reject(new ChallengeLibraryStorageError(blockedMessage));
		};
	});
}

export default openVersionedDatabase;
