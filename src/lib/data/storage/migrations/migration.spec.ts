import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type ChallengeLibrary from '../../challenge-library';
import {
	CHALLENGE_FORMAT_VERSION,
	ChallengeLibrarySchemaMigrationRequiredError as challengeLibrarySchemaMigrationRequiredError,
	loadChallengeLibrary,
	saveChallengeLibrary,
	type Challenge
} from '#lib/data';
import { createUuid } from '#lib/common';
import { loadChallengeLibraryWithMigration } from '#lib/challenge';
import { LIBRARY_KEY, OBJECT_STORE_NAME } from './index';
import { createVersion1DatabaseSchema, V1_SCHEMA_VERSION as SCHEMA_VERSION } from './v1';

const DATABASE_NAME = 'soulstone-challenge-library';
let indexedDbFactory: IDBFactory;

const challenge: Challenge = {
	id: createUuid(),
	name: 'Saved',
	createdAt: new Date('2026-01-01T00:00:00.000Z'),
	updatedAt: new Date('2026-01-01T00:00:00.000Z'),
	factions: [],
	npcTypes: [],
	fairnessWeight: 3,
	isFinished: false,
	creatures: []
};

const library: ChallengeLibrary = {
	formatVersion: CHALLENGE_FORMAT_VERSION,
	challenges: [challenge]
};

function deleteDatabase(): Promise<void> {
	return new Promise((resolve, reject) => {
		const request = indexedDbFactory.deleteDatabase(DATABASE_NAME);
		request.onsuccess = () => resolve();
		request.onerror = () => reject(request.error);
		request.onblocked = () => reject(new Error('Deleting the test database was blocked.'));
	});
}

async function seedVersion1Library(): Promise<void> {
	const database = await new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDbFactory.open(DATABASE_NAME, SCHEMA_VERSION);
		request.onupgradeneeded = () => createVersion1DatabaseSchema(request.result);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
	expect(database.version).toBe(1);

	try {
		await new Promise<void>((resolve, reject) => {
			const transaction = database.transaction(OBJECT_STORE_NAME, 'readwrite');
			transaction.objectStore(OBJECT_STORE_NAME).put(library, LIBRARY_KEY);
			transaction.oncomplete = () => resolve();
			transaction.onerror = () => reject(transaction.error);
			transaction.onabort = () => reject(transaction.error);
		});
	} finally {
		database.close();
	}
}

beforeEach(async () => {
	indexedDbFactory = new IDBFactory();
	await deleteDatabase();
});

afterEach(async () => {
	await deleteDatabase();
});

describe('challenge library storage migrations', () => {
	it('creates the latest schema when opening a new database', async () => {
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: []
		});

		const database = await new Promise<IDBDatabase>((resolve, reject) => {
			const request = indexedDbFactory.open(DATABASE_NAME);
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		try {
			expect(database.version).toBe(2);
			expect(database.objectStoreNames.contains(OBJECT_STORE_NAME)).toBe(true);
		} finally {
			database.close();
		}
	});

	it('preserves the version 1 library when upgrading to version 2', async () => {
		await seedVersion1Library();

		await expect(loadChallengeLibrary(indexedDbFactory)).rejects.toMatchObject({
			constructor: challengeLibrarySchemaMigrationRequiredError,
			schemaVersion: 1
		});
		await expect(saveChallengeLibrary(library, indexedDbFactory)).rejects.toBeInstanceOf(
			challengeLibrarySchemaMigrationRequiredError
		);
		const oldDatabase = await new Promise<IDBDatabase>((resolve, reject) => {
			const request = indexedDbFactory.open(DATABASE_NAME);
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		expect(oldDatabase.version).toBe(1);
		oldDatabase.close();

		await expect(
			loadChallengeLibraryWithMigration(async () => false, indexedDbFactory)
		).resolves.toMatchObject({ library });

		const database = await new Promise<IDBDatabase>((resolve, reject) => {
			const request = indexedDbFactory.open(DATABASE_NAME);
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		try {
			expect(database.version).toBe(2);
			const storedLibrary = await new Promise<unknown>((resolve, reject) => {
				const request = database
					.transaction(OBJECT_STORE_NAME, 'readonly')
					.objectStore(OBJECT_STORE_NAME)
					.get(LIBRARY_KEY);
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			expect(storedLibrary).toEqual(library);
		} finally {
			database.close();
		}
	});
});
