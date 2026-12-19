import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import loadChallengeLibraryWithMigration from './load-challenge-library-with-migration';
import backupChallengeLibraryToJsonFile from './backup-challenge-library-to-json-file';
import {
	ChallengeLibraryMigrationRequiredError,
	ChallengeLibraryStorageError,
	ChallengeLibraryValidationError,
	loadChallengeLibrary,
	saveChallengeLibrary,
	CHALLENGE_FORMAT_VERSION,
	v1_createVersion1DatabaseSchema as createVersion1DatabaseSchema,
	V1_SCHEMA_VERSION as SCHEMA_VERSION
} from '#lib/challenge';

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

async function seedVersion1Database(value: unknown): Promise<void> {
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
			transaction.onabort = () => reject(transaction.error);
		});
	} finally {
		database.close();
	}
}

async function readDatabaseVersion(): Promise<number> {
	const database = await new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDbFactory.open(DATABASE_NAME);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
	try {
		return database.version;
	} finally {
		database.close();
	}
}

async function readStoredLibraryValue(): Promise<unknown> {
	const database = await new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDbFactory.open(DATABASE_NAME);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
	try {
		return await new Promise((resolve, reject) => {
			const request = database
				.transaction(OBJECT_STORE_NAME, 'readonly')
				.objectStore(OBJECT_STORE_NAME)
				.get('current');
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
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

describe('library file workflows', () => {
	it('initializes a new database without asking for a backup', async () => {
		const chooseBackup = vi.fn(async () => true);

		await expect(
			loadChallengeLibraryWithMigration(chooseBackup, indexedDbFactory)
		).resolves.toMatchObject({ library });

		expect(chooseBackup).not.toHaveBeenCalled();
		expect(await readDatabaseVersion()).toBe(2);
	});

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

	it.each([true, false])(
		'asks whether to back up the old database before a schema upgrade (%s)',
		async (hasBackup) => {
			const storedLibrary = { ...library, retainedField: { value: 'preserve me' } };
			await seedVersion1Database(storedLibrary);
			let backupBlob: Blob | undefined;
			const createObjectUrl = vi.fn((blob: Blob) => {
				backupBlob = blob;
				return 'blob:backup';
			});
			stubObjectUrl(createObjectUrl, vi.fn());
			vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
			const chooseBackup = vi.fn(async () => hasBackup);

			await expect(
				loadChallengeLibraryWithMigration(chooseBackup, indexedDbFactory)
			).resolves.toMatchObject({ library });

			expect(chooseBackup).toHaveBeenCalledOnce();
			expect(createObjectUrl).toHaveBeenCalledTimes(hasBackup ? 1 : 0);
			expect(await readDatabaseVersion()).toBe(2);
			if (hasBackup) {
				if (!backupBlob) throw new Error('The schema backup download was not created.');
				expect(JSON.parse(await backupBlob.text())).toEqual(storedLibrary);
			}
		}
	);

	it('uses one backup choice for a schema and data-format upgrade together', async () => {
		const source = { formatVersion: 1, challenges: [] };
		await seedVersion1Database(source);
		const createObjectUrl = vi.fn(() => 'blob:backup');
		let backupBlob: Blob | undefined;
		stubObjectUrl((blob: Blob) => {
			backupBlob = blob;
			return createObjectUrl();
		}, vi.fn());
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
		const chooseBackup = vi.fn(async () => true);

		await expect(
			loadChallengeLibraryWithMigration(chooseBackup, indexedDbFactory)
		).resolves.toMatchObject({ library });

		expect(chooseBackup).toHaveBeenCalledOnce();
		expect(createObjectUrl).toHaveBeenCalledOnce();
		if (!backupBlob) throw new Error('The combined migration backup was not created.');
		expect(JSON.parse(await backupBlob.text())).toEqual(source);
	});

	it('keeps the old schema and permits retry when the schema backup cannot start', async () => {
		await seedVersion1Database(library);
		stubObjectUrl(() => 'blob:backup', vi.fn());
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			throw new Error('Blocked');
		});
		await expect(
			loadChallengeLibraryWithMigration(async () => true, indexedDbFactory)
		).rejects.toMatchObject({ code: 'download-failed' });
		expect(await readDatabaseVersion()).toBe(1);
		expect(await readStoredLibraryValue()).toEqual(library);

		click.mockImplementation(() => {});
		await expect(
			loadChallengeLibraryWithMigration(async () => true, indexedDbFactory)
		).resolves.toMatchObject({ library });
		expect(await readDatabaseVersion()).toBe(2);
	});

	it('keeps the old schema and permits retry when an upgrade is blocked', async () => {
		await seedVersion1Database(library);
		const blocker = await new Promise<IDBDatabase>((resolve, reject) => {
			const request = indexedDbFactory.open(DATABASE_NAME);
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});

		try {
			await expect(
				loadChallengeLibraryWithMigration(async () => false, indexedDbFactory)
			).rejects.toMatchObject({
				constructor: ChallengeLibraryStorageError,
				message: 'Upgrading challenge library storage was blocked.'
			});
		} finally {
			blocker.close();
		}
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(await readDatabaseVersion()).toBe(1);
		expect(await readStoredLibraryValue()).toEqual(library);

		await expect(
			loadChallengeLibraryWithMigration(async () => false, indexedDbFactory)
		).resolves.toMatchObject({ library });
		expect(await readDatabaseVersion()).toBe(2);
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
