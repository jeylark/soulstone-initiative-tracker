import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	backupChallengeLibraryToJsonFile,
	loadChallengeLibraryWithMigration
} from './library-files';
import { CHALLENGE_FORMAT_VERSION } from '../core/model';
import {
	ChallengeLibraryMigrationRequiredError,
	ChallengeLibraryStorageError,
	ChallengeLibraryValidationError,
	loadChallengeLibrary,
	saveChallengeLibrary
} from '../storage/storage';
import { createVersion1DatabaseSchema, SCHEMA_VERSION } from '../storage/migrations/v1/schema';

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
	const database = await new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDbFactory.open(DATABASE_NAME, SCHEMA_VERSION);
		request.onupgradeneeded = () => createVersion1DatabaseSchema(request.result);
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
	createObjectUrl: () => string,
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

describe('library file workflows', () => {
	it.each([true, false])('migrates a saved library after backup choice %s', async (hasBackup) => {
		await seedStoredLibrary({ formatVersion: 1, challenges: [] });
		const createObjectUrl = vi.fn(() => 'blob:backup');
		stubObjectUrl(createObjectUrl, vi.fn());
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		const chooseBackup = vi.fn(async () => hasBackup);

		await expect(
			loadChallengeLibraryWithMigration(chooseBackup, indexedDbFactory)
		).resolves.toMatchObject({
			library
		});
		expect(chooseBackup).toHaveBeenCalledOnce();
		expect(createObjectUrl).toHaveBeenCalledTimes(hasBackup ? 1 : 0);
	});

	it('keeps the original and permits retry when the backup cannot start', async () => {
		const source = { formatVersion: 1, challenges: [] };
		await seedStoredLibrary(source);
		stubObjectUrl(() => 'blob:backup', vi.fn());
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			throw new Error('Blocked');
		});
		await expect(
			loadChallengeLibraryWithMigration(async () => true, indexedDbFactory)
		).rejects.toMatchObject({
			code: 'download-failed'
		});
		await expect(loadChallengeLibrary(indexedDbFactory)).rejects.toBeInstanceOf(
			ChallengeLibraryMigrationRequiredError
		);
		click.mockImplementation(() => {});
		await expect(
			loadChallengeLibraryWithMigration(async () => true, indexedDbFactory)
		).resolves.toMatchObject({
			library
		});
	});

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
