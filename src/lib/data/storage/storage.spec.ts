import { IDBDatabase as FakeIDBDatabase, IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	CHALLENGE_FORMAT_VERSION,
	ChallengeLibraryMigrationRequiredError as challengeLibraryMigrationRequiredError,
	ChallengeLibraryStorageError as challengeLibraryStorageError,
	ChallengeLibraryValidationError as challengeLibraryValidationError,
	loadChallengeLibrary,
	loadChallengeLibraryWithDiagnostics,
	migrateStoredChallengeLibrary,
	saveChallengeLibrary,
	saveChallengesToLibrary,
	saveChallengeToLibrary,
	type Challenge,
	type ChallengeLibrary
} from '#lib/data';
import { createUuid } from '#lib/common';

const DATABASE_NAME = 'soulstone-challenge-library';
const OBJECT_STORE_NAME = 'challengeLibrary';
const LIBRARY_KEY = 'current';
let indexedDbFactory: IDBFactory;

const emptyLibrary: ChallengeLibrary = {
	formatVersion: CHALLENGE_FORMAT_VERSION,
	challenges: []
};

const library: ChallengeLibrary = {
	...emptyLibrary,
	challenges: [createChallenge('Saved')]
};

function createChallenge(name: string): Challenge {
	const date = new Date('2026-01-01T00:00:00.000Z');
	return {
		id: createUuid(),
		name,
		createdAt: date,
		updatedAt: date,
		factions: [],
		npcTypes: [],
		fairnessWeight: 3,
		isFinished: false,
		creatures: []
	};
}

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
			transaction.objectStore(OBJECT_STORE_NAME).put(value, LIBRARY_KEY);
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

describe('challenge library storage', () => {
	it('requires migration before reading or replacing a version 1 library', async () => {
		const source = { formatVersion: 1, challenges: [createChallenge('Old')] };
		await seedStoredLibrary(source);

		await expect(loadChallengeLibrary(indexedDbFactory)).rejects.toMatchObject({
			constructor: challengeLibraryMigrationRequiredError,
			source
		});
		await expect(saveChallengeLibrary(emptyLibrary, indexedDbFactory)).rejects.toBeInstanceOf(
			challengeLibraryMigrationRequiredError
		);
		await expect(loadChallengeLibrary(indexedDbFactory)).rejects.toMatchObject({ source });
	});

	it('migrates the raw library without losing drafts or unreadable records', async () => {
		const draft = { ...createChallenge('Draft'), fairnessWeight: -1 };
		const source = {
			formatVersion: 1,
			challenges: [draft, { name: 'Unreadable', creatures: null }]
		};
		await seedStoredLibrary(source);

		await migrateStoredChallengeLibrary(source, indexedDbFactory);

		expect(source.formatVersion).toBe(1);
		await expect(loadChallengeLibraryWithDiagnostics(indexedDbFactory)).resolves.toMatchObject({
			library: { formatVersion: CHALLENGE_FORMAT_VERSION, challenges: [draft] },
			unreadableChallenges: [{ index: 1, name: 'Unreadable' }]
		});
		await saveChallengeToLibrary(createChallenge('New'), indexedDbFactory);
		expect(
			(await loadChallengeLibraryWithDiagnostics(indexedDbFactory)).unreadableChallenges
		).toHaveLength(1);
	});

	it('migrates a format 0.1.1 library and replaces legacy faction identifiers', async () => {
		const challenge = createChallenge('Old');
		const source = {
			formatVersion: '0.1.1',
			challenges: [
				{
					...challenge,
					factions: [{ id: createUuid(), name: 'Players', color: 'blue' }]
				}
			]
		};
		await seedStoredLibrary(source);

		await migrateStoredChallengeLibrary(source, indexedDbFactory);

		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toMatchObject({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [{ factions: [{ color: 'sapphire' }] }]
		});
	});

	it('initializes completion state when migrating a format 0.2.0 library', async () => {
		const source = {
			formatVersion: '0.2.0',
			challenges: [{ ...createChallenge('Old'), isFinished: true }]
		};
		await seedStoredLibrary(source);

		await migrateStoredChallengeLibrary(source, indexedDbFactory);

		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toMatchObject({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [{ isFinished: false }]
		});
	});

	it('does not replace a library changed after its migration was prepared', async () => {
		const source = { formatVersion: 1, challenges: [createChallenge('Old')] };
		const newer = { formatVersion: 1, challenges: [createChallenge('Changed in another tab')] };
		await seedStoredLibrary(newer);

		await expect(migrateStoredChallengeLibrary(source, indexedDbFactory)).rejects.toThrow(
			/changed/i
		);
		await expect(loadChallengeLibrary(indexedDbFactory)).rejects.toMatchObject({ source: newer });
	});

	it('does not replace a saved library with an unsupported version', async () => {
		const source = { formatVersion: '0.1.2', challenges: [] };
		await seedStoredLibrary(source);
		await expect(saveChallengeLibrary(emptyLibrary, indexedDbFactory)).rejects.toBeInstanceOf(
			challengeLibraryValidationError
		);
		await expect(loadChallengeLibrary(indexedDbFactory)).rejects.toMatchObject({
			issues: [{ path: '$.formatVersion' }]
		});
	});

	it('retains the original library when migration cannot write', async () => {
		const source = { formatVersion: 1, challenges: [createChallenge('Old')] };
		await seedStoredLibrary(source);
		const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
			throw new DOMException('Storage full', 'QuotaExceededError');
		});
		await expect(migrateStoredChallengeLibrary(source, indexedDbFactory)).rejects.toBeInstanceOf(
			challengeLibraryStorageError
		);
		put.mockRestore();
		await expect(loadChallengeLibrary(indexedDbFactory)).rejects.toMatchObject({ source });
	});

	it('saves a batch together while retaining existing challenges and unreadable records', async () => {
		await seedStoredLibrary({
			...library,
			challenges: [...library.challenges, { name: 'Broken' }]
		});
		const imported = [createChallenge('First'), createChallenge('Second')];
		await saveChallengesToLibrary(imported, indexedDbFactory);
		const result = await loadChallengeLibraryWithDiagnostics(indexedDbFactory);
		expect(result.library.challenges).toEqual([...library.challenges, ...imported]);
		expect(result.unreadableChallenges[0]?.name).toBe('Broken');
	});

	it('leaves storage unchanged when any challenge in a batch has conflicting identities', async () => {
		await saveChallengeLibrary(library, indexedDbFactory);
		const first = createChallenge('First');
		const second: Challenge = {
			...createChallenge('Second'),
			factions: [{ id: first.id, name: 'Conflict', color: 'sapphire' }]
		};
		await expect(saveChallengesToLibrary([first, second], indexedDbFactory)).rejects.toBeInstanceOf(
			challengeLibraryValidationError
		);
		expect(await loadChallengeLibrary(indexedDbFactory)).toEqual(library);
	});

	it('keeps editable invalid drafts when adding a batch', async () => {
		const draft = { ...createChallenge('Draft'), fairnessWeight: -1 };
		await saveChallengeToLibrary(draft, indexedDbFactory);
		const imported = [createChallenge('First'), createChallenge('Second')];
		await saveChallengesToLibrary(imported, indexedDbFactory);
		expect((await loadChallengeLibrary(indexedDbFactory)).challenges).toEqual([draft, ...imported]);
	});

	it('returns an empty versioned library when none has been saved', async () => {
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(emptyLibrary);
	});

	it('saves and reloads a valid challenge library', async () => {
		await saveChallengeLibrary(library, indexedDbFactory);

		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(library);
	});

	it('saves and reloads unfinished Spawn editing state', async () => {
		const factionId = createUuid();
		const creatureId = createUuid();
		const turnId = createUuid();
		const editing: Challenge = {
			...createChallenge('Editing'),
			factions: [{ id: factionId, name: 'Players', color: 'sapphire' }],
			creatures: [
				{
					id: creatureId,
					kind: 'character',
					name: 'Aria',
					factionId,
					isHidden: false,
					turns: [{ id: turnId, initiative: { kind: 'roll', mode: 'manual' } }]
				}
			],
			runState: {
				initiativeResults: { [turnId]: 9 },
				generatedTurnOrder: [{ kind: 'spawn' }],
				spawnCount: 1,
				spawnEdit: {
					newCreatureIds: [creatureId],
					newNpcTypeIds: [],
					newTurnIds: [turnId],
					lockedInitiativeTurnIds: [turnId]
				}
			}
		};
		const editingLibrary = { ...emptyLibrary, challenges: [editing] };

		await saveChallengeLibrary(editingLibrary, indexedDbFactory);

		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(editingLibrary);
	});

	it('rejects invalid stored data and reports its validation issues', async () => {
		await seedStoredLibrary({ ...library, formatVersion: 2 });

		await expect(loadChallengeLibrary(indexedDbFactory)).rejects.toMatchObject({
			constructor: challengeLibraryValidationError,
			issues: [{ path: '$.formatVersion' }]
		});
	});

	it('does not save invalid data', async () => {
		const invalidLibrary = { ...library, formatVersion: 2 };

		await expect(saveChallengeLibrary(invalidLibrary, indexedDbFactory)).rejects.toBeInstanceOf(
			challengeLibraryValidationError
		);
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(emptyLibrary);
	});

	it('adds a challenge to an empty library', async () => {
		const challenge = createChallenge('First');

		await saveChallengeToLibrary(challenge, indexedDbFactory);

		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual({
			...emptyLibrary,
			challenges: [challenge]
		});
	});

	it('saves a challenge while retaining unreadable existing records', async () => {
		const savedChallenge = createChallenge('Saved');
		const invalidChallenge = { ...createChallenge('Invalid'), creatures: null };
		const newChallenge = createChallenge('New');
		await seedStoredLibrary({
			...emptyLibrary,
			challenges: [savedChallenge, invalidChallenge]
		});

		await saveChallengeToLibrary(newChallenge, indexedDbFactory);

		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual({
			...emptyLibrary,
			challenges: [savedChallenge, newChallenge]
		});
		await expect(loadChallengeLibraryWithDiagnostics(indexedDbFactory)).resolves.toMatchObject({
			unreadableChallenges: [
				{ index: 1, name: 'Invalid', issues: [{ path: '$.challenges[1].creatures' }] }
			]
		});
	});

	it('loads healthy challenges independently and reports unreadable entries', async () => {
		await seedStoredLibrary({ ...library, challenges: [null, ...library.challenges] });
		await expect(loadChallengeLibraryWithDiagnostics(indexedDbFactory)).resolves.toMatchObject({
			library,
			unreadableChallenges: [{ index: 0, issues: [{ path: '$.challenges[0]' }] }]
		});
	});

	it('allows creation when all existing challenges are unreadable and retains their diagnostics', async () => {
		await seedStoredLibrary({ ...emptyLibrary, challenges: [null, { name: 'Broken' }] });
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(emptyLibrary);
		const challenge = createChallenge('New');
		await saveChallengeToLibrary(challenge, indexedDbFactory);
		const result = await loadChallengeLibraryWithDiagnostics(indexedDbFactory);
		expect(result.library.challenges).toEqual([challenge]);
		expect(result.unreadableChallenges.map((entry) => entry.index)).toEqual([0, 1]);
		expect(result.unreadableChallenges[1].name).toBe('Broken');
	});

	it('isolates duplicate identities without blocking edits to the readable first copy', async () => {
		const challenge = createChallenge('Duplicate');
		await seedStoredLibrary({ ...emptyLibrary, challenges: [challenge, challenge] });
		const result = await loadChallengeLibraryWithDiagnostics(indexedDbFactory);
		expect(result.library.challenges).toEqual([challenge]);
		expect(result.unreadableChallenges).toMatchObject([
			{ index: 1, issues: [{ path: '$.challenges[1].id' }] }
		]);
		await saveChallengeToLibrary({ ...challenge, name: 'Renamed' }, indexedDbFactory);
		const updated = await loadChallengeLibraryWithDiagnostics(indexedDbFactory);
		expect(updated.library.challenges[0].name).toBe('Renamed');
		expect(updated.unreadableChallenges[0].name).toBe('Duplicate');
	});

	it('does not overwrite an unreadable-only record by ID', async () => {
		const challenge = createChallenge('Unreadable');
		await seedStoredLibrary({ ...emptyLibrary, challenges: [{ ...challenge, creatures: null }] });
		await expect(saveChallengeToLibrary(challenge, indexedDbFactory)).rejects.toBeInstanceOf(
			challengeLibraryValidationError
		);
	});

	it('loads and saves a draft with a missing faction reference', async () => {
		const challenge = createChallenge('Missing faction');
		challenge.creatures = [
			{
				id: createUuid(),
				kind: 'character',
				name: 'Hero',
				factionId: createUuid(),
				isHidden: false,
				turns: []
			}
		];
		await saveChallengeToLibrary(challenge, indexedDbFactory);
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual({
			...emptyLibrary,
			challenges: [challenge]
		});
	});

	it('removes obsolete relative distance from all turns without assigning sibling indices', async () => {
		const challenge = createChallenge('Legacy');
		const factionId = createUuid();
		const targetTurnId = createUuid();
		const target = { id: targetTurnId, initiative: { kind: 'static' as const, value: 10 } };
		const turns = Array.from({ length: 4 }, () => ({
			id: createUuid(),
			initiative: {
				kind: 'relative-position' as const,
				relation: 'after' as const,
				targetTurnId,
				distance: 1
			}
		}));
		const creature = {
			id: createUuid(),
			kind: 'character' as const,
			name: 'Hero',
			factionId,
			isHidden: false,
			turns: [target, ...turns]
		};
		await seedStoredLibrary({
			...emptyLibrary,
			unused: 'legacy',
			challenges: [
				{
					...challenge,
					factions: [{ id: factionId, name: 'Players', color: 'sapphire' }],
					creatures: [creature]
				}
			]
		});
		const result = await loadChallengeLibrary(indexedDbFactory);
		expect(result.challenges[0].creatures[0].turns).toEqual([
			target,
			...turns.map((turn) => ({
				id: turn.id,
				initiative: { kind: 'relative-position', relation: 'after', targetTurnId }
			}))
		]);
		expect(result).not.toHaveProperty('unused');
	});

	it('replaces a saved challenge by ID, keeping others', async () => {
		const first = createChallenge('First');
		const second = createChallenge('Second');
		await saveChallengeToLibrary(first, indexedDbFactory);
		await saveChallengeToLibrary(second, indexedDbFactory);

		const renamedFirst = { ...first, name: 'Renamed' };
		await saveChallengeToLibrary(renamedFirst, indexedDbFactory);

		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual({
			...emptyLibrary,
			challenges: [renamedFirst, second]
		});
	});

	it('saves and reloads a challenge with finite setup-invalid values', async () => {
		const draft = { ...createChallenge('Draft'), fairnessWeight: -1 };

		await saveChallengeToLibrary(draft, indexedDbFactory);

		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual({
			...emptyLibrary,
			challenges: [draft]
		});
	});

	it('preserves numeric setup-invalid values for repair', async () => {
		const invalid = { ...createChallenge('Bad'), fairnessWeight: Number.NaN };

		await saveChallengeToLibrary(invalid, indexedDbFactory);
		await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual({
			...emptyLibrary,
			challenges: [invalid]
		});
	});

	describe('failures', () => {
		afterEach(() => {
			vi.restoreAllMocks();
		});

		function abortReadwriteTransactions(): void {
			const transaction = FakeIDBDatabase.prototype.transaction;
			vi.spyOn(FakeIDBDatabase.prototype, 'transaction').mockImplementation(function (
				this: InstanceType<typeof FakeIDBDatabase>,
				...args: Parameters<typeof transaction>
			) {
				const created = transaction.apply(this, args);
				if (args[1] === 'readwrite') queueMicrotask(() => created.abort());
				return created;
			});
		}

		async function readStoredValue(): Promise<unknown> {
			const database = await new Promise<IDBDatabase>((resolve, reject) => {
				const request = indexedDbFactory.open(DATABASE_NAME, 2);
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			try {
				return await new Promise((resolve, reject) => {
					const request = database
						.transaction(OBJECT_STORE_NAME, 'readonly')
						.objectStore(OBJECT_STORE_NAME)
						.get(LIBRARY_KEY);
					request.onsuccess = () => resolve(request.result);
					request.onerror = () => reject(request.error);
				});
			} finally {
				database.close();
			}
		}

		it('reports an aborted whole-library save and keeps the previous library', async () => {
			await saveChallengeLibrary(library, indexedDbFactory);
			abortReadwriteTransactions();

			await expect(
				saveChallengeLibrary(
					{ ...emptyLibrary, challenges: [createChallenge('New')] },
					indexedDbFactory
				)
			).rejects.toBeInstanceOf(challengeLibraryStorageError);

			vi.restoreAllMocks();
			await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(library);
		});

		it('saves nothing from a batch when the write fails, preserving unreadable records', async () => {
			const stored = { ...library, challenges: [...library.challenges, { name: 'Broken' }] };
			await seedStoredLibrary(stored);
			abortReadwriteTransactions();

			await expect(
				saveChallengesToLibrary(
					[createChallenge('First'), createChallenge('Second')],
					indexedDbFactory
				)
			).rejects.toBeInstanceOf(challengeLibraryStorageError);

			vi.restoreAllMocks();
			expect(await readStoredValue()).toEqual(stored);
		});

		it('reports a failed first save without creating a library', async () => {
			abortReadwriteTransactions();

			await expect(
				saveChallengeToLibrary(createChallenge('First'), indexedDbFactory)
			).rejects.toBeInstanceOf(challengeLibraryStorageError);

			vi.restoreAllMocks();
			await expect(loadChallengeLibrary(indexedDbFactory)).resolves.toEqual(emptyLibrary);
		});

		it.each([
			['load', () => loadChallengeLibrary(undefined as never)],
			['diagnostic load', () => loadChallengeLibraryWithDiagnostics(undefined as never)],
			['save', () => saveChallengeLibrary(library, undefined as never)],
			['challenge save', () => saveChallengeToLibrary(createChallenge('New'), undefined as never)]
		])('reports unavailable IndexedDB as a storage error during %s', async (description, run) => {
			await expect(run()).rejects.toMatchObject({
				constructor: challengeLibraryStorageError,
				message: 'IndexedDB is not available.'
			});
		});

		it('reports a failure to open storage with the browser exception', async () => {
			const failingFactory = {
				open: () => {
					const request = { error: null, onerror: null } as unknown as IDBOpenDBRequest;
					queueMicrotask(() => {
						Object.defineProperty(request, 'error', { value: new DOMException('Denied') });
						request.onerror?.(new Event('error'));
					});
					return request;
				}
			} as unknown as IDBFactory;

			const error = await loadChallengeLibrary(failingFactory).catch((caught: unknown) => caught);

			expect(error).toBeInstanceOf(challengeLibraryStorageError);
			expect(error).toMatchObject({
				message: 'Unable to open challenge library storage.',
				cause: { message: 'Denied' }
			});
		});

		it('reports a blocked open as a storage error', async () => {
			const blockedFactory = {
				open: () => {
					const request = { onblocked: null } as unknown as IDBOpenDBRequest;
					queueMicrotask(() => request.onblocked?.(new Event('blocked') as IDBVersionChangeEvent));
					return request;
				}
			} as unknown as IDBFactory;

			await expect(
				saveChallengeToLibrary(createChallenge('New'), blockedFactory)
			).rejects.toMatchObject({
				constructor: challengeLibraryStorageError,
				message: 'Opening challenge library storage was blocked.'
			});
		});

		it.each([
			['an unsupported version', { ...library, formatVersion: 2 }],
			['a malformed envelope', { formatVersion: CHALLENGE_FORMAT_VERSION, challenges: 'broken' }],
			['a non-object value', 'broken']
		])(
			'does not overwrite a stored library with %s when saving a challenge',
			async (description, stored) => {
				await seedStoredLibrary(stored);

				await expect(
					saveChallengeToLibrary(createChallenge('New'), indexedDbFactory)
				).rejects.toBeInstanceOf(challengeLibraryValidationError);
				await expect(
					saveChallengesToLibrary([createChallenge('New')], indexedDbFactory)
				).rejects.toBeInstanceOf(challengeLibraryValidationError);

				expect(await readStoredValue()).toEqual(stored);
			}
		);

		it.each([
			['an unsupported version', { ...library, formatVersion: 2 }],
			['a malformed envelope', { formatVersion: CHALLENGE_FORMAT_VERSION, challenges: 'broken' }]
		])('reports %s as a library-level error from both loaders', async (description, stored) => {
			await seedStoredLibrary(stored);

			await expect(loadChallengeLibrary(indexedDbFactory)).rejects.toBeInstanceOf(
				challengeLibraryValidationError
			);
			await expect(loadChallengeLibraryWithDiagnostics(indexedDbFactory)).rejects.toBeInstanceOf(
				challengeLibraryValidationError
			);
		});

		it('rejects an unreadable challenge in a batch without touching storage', async () => {
			await saveChallengeLibrary(library, indexedDbFactory);

			await expect(
				saveChallengesToLibrary(
					[createChallenge('Valid'), { ...createChallenge('Invalid'), creatures: null } as never],
					indexedDbFactory
				)
			).rejects.toBeInstanceOf(challengeLibraryValidationError);

			expect(await readStoredValue()).toEqual(library);
		});
	});

	it('isolates data between IndexedDB factories', async () => {
		const otherIndexedDbFactory = new IDBFactory();
		await saveChallengeLibrary(library, indexedDbFactory);

		await expect(loadChallengeLibrary(otherIndexedDbFactory)).resolves.toEqual(emptyLibrary);
	});
});
