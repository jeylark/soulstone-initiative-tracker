import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import backupChallengeLibraryToJsonFile from './backup-challenge-library-to-json-file';
import {
	ChallengeLibraryStorageError,
	ChallengeLibraryValidationError,
	CHALLENGE_FORMAT_VERSION,
	loadChallengeLibrary,
	saveChallengeLibrary
} from '#lib/data';

const DATABASE_NAME = 'soulstone-challenge-library';
const OBJECT_STORE_NAME = 'challengeLibrary';
const library = { formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [] };
let indexedDbFactory: IDBFactory;

function deleteDatabase(): Promise<void> {
	return new Promise((resolve, reject) => {
		const request = indexedDbFactory.deleteDatabase(DATABASE_NAME);
		request.onsuccess = () => resolve();
		request.onerror = () => reject(request.error);
		request.onblocked = () => reject(new Error('Deleting the test database was blocked.'));
	});
}

async function seedStoredLibrary(value: unknown): Promise<void> {
	await loadChallengeLibrary(indexedDbFactory);
	const database = await new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDbFactory.open(DATABASE_NAME);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
	try {
		await new Promise<void>((resolve, reject) => {
			const transaction = database.transaction(OBJECT_STORE_NAME, 'readwrite');
			transaction.objectStore(OBJECT_STORE_NAME).put(value, 'current');
			transaction.oncomplete = () => resolve();
			transaction.onerror = () => reject(transaction.error);
		});
	} finally {
		database.close();
	}
}

function stubObjectUrl(
	createObjectUrl: (blob: Blob) => string,
	revokeObjectUrl: (url: string) => void
): void {
	const urlConstructor = class extends URL {};
	Reflect.set(urlConstructor, 'createObjectURL', createObjectUrl);
	Reflect.set(urlConstructor, 'revokeObjectURL', revokeObjectUrl);
	vi.stubGlobal('URL', urlConstructor);
}

beforeEach(async () => {
	indexedDbFactory = new IDBFactory();
	await deleteDatabase();
});

afterEach(async () => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	await deleteDatabase();
});

describe('backupChallengeLibraryToJsonFile', () => {
	it('backs up the current database as a downloadable full-library JSON file', async () => {
		await saveChallengeLibrary(library, indexedDbFactory);
		const createObjectUrl = vi.fn(() => 'blob:backup');
		const revokeObjectUrl = vi.fn();
		stubObjectUrl(createObjectUrl, revokeObjectUrl);
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

		await backupChallengeLibraryToJsonFile(indexedDbFactory);

		expect(createObjectUrl).toHaveBeenCalledOnce();
		expect(click).toHaveBeenCalledOnce();
		expect(revokeObjectUrl).toHaveBeenCalledWith('blob:backup');
	});

	it('does not start a download when the stored library cannot be read', async () => {
		const createObjectUrl = vi.fn(() => 'blob:backup');
		stubObjectUrl(createObjectUrl, vi.fn());
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		await seedStoredLibrary({ formatVersion: 2, challenges: [] });

		await expect(backupChallengeLibraryToJsonFile(indexedDbFactory)).rejects.toBeInstanceOf(
			ChallengeLibraryValidationError
		);

		expect(createObjectUrl).not.toHaveBeenCalled();
		expect(click).not.toHaveBeenCalled();
	});

	it('reports unavailable storage without starting a download', async () => {
		const createObjectUrl = vi.fn(() => 'blob:backup');
		stubObjectUrl(createObjectUrl, vi.fn());

		await expect(backupChallengeLibraryToJsonFile(undefined as never)).rejects.toBeInstanceOf(
			ChallengeLibraryStorageError
		);

		expect(createObjectUrl).not.toHaveBeenCalled();
	});

	it('leaves the stored library unchanged when the download fails', async () => {
		await saveChallengeLibrary(library, indexedDbFactory);
		stubObjectUrl(() => 'blob:backup', vi.fn());
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			throw new Error('Blocked');
		});

		await expect(backupChallengeLibraryToJsonFile(indexedDbFactory)).rejects.toMatchObject({
			code: 'download-failed'
		});

		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(library);
	});
});
