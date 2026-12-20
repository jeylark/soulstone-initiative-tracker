import type { DeepReadonly } from '#lib/common';
import type LiveSessionCredential from './live-session-credential';
import LiveSessionCredentialStorageError from './live-session-credential-storage-error';

type CredentialStorageOperation =
	| Readonly<{ kind: 'get'; challengeId: string }>
	| Readonly<{ kind: 'save'; credential: DeepReadonly<LiveSessionCredential> }>
	| Readonly<{ kind: 'delete'; challengeId: string }>;

const DATABASE_NAME = 'soulstone-live-session-credentials';
const DATABASE_VERSION = 1;
const OBJECT_STORE_NAME = 'credentials';

/**
 * Runs one operation against the session credential object store.
 */
function withLiveSessionCredentialObjectStore(
	indexedDbFactory: Readonly<IDBFactory>,
	mode: IDBTransactionMode,
	storageOperation: CredentialStorageOperation,
	operation: string
): Promise<unknown> {
	if (!indexedDbFactory) {
		return Promise.reject(
			new LiveSessionCredentialStorageError('IndexedDB is not available for session credentials.')
		);
	}

	return new Promise((resolve, reject) => {
		const request = indexedDbFactory.open(DATABASE_NAME, DATABASE_VERSION);
		request.onupgradeneeded = () => {
			if (!request.result.objectStoreNames.contains(OBJECT_STORE_NAME)) {
				request.result.createObjectStore(OBJECT_STORE_NAME, { keyPath: 'challengeId' });
			}
		};
		request.onsuccess = () => {
			const database = request.result;
			database.onversionchange = () => database.close();
			const transaction = database.transaction(OBJECT_STORE_NAME, mode);
			const objectStore = transaction.objectStore(OBJECT_STORE_NAME);
			const storeRequest =
				storageOperation.kind === 'get'
					? objectStore.get(storageOperation.challengeId)
					: storageOperation.kind === 'save'
						? objectStore.put(storageOperation.credential)
						: objectStore.delete(storageOperation.challengeId);
			let result: unknown;
			storeRequest.onsuccess = () => {
				result = storeRequest.result;
			};
			transaction.oncomplete = () => {
				database.close();
				resolve(result);
			};
			transaction.onerror = () => {
				database.close();
				reject(new LiveSessionCredentialStorageError(`Unable to ${operation}.`));
			};
			transaction.onabort = () => {
				database.close();
				reject(new LiveSessionCredentialStorageError(`${operation} was aborted.`));
			};
		};
		request.onerror = () => {
			reject(new LiveSessionCredentialStorageError('Unable to open session credential storage.'));
		};
		request.onblocked = () => {
			reject(
				new LiveSessionCredentialStorageError('Opening session credential storage was blocked.')
			);
		};
	});
}

export default withLiveSessionCredentialObjectStore;
