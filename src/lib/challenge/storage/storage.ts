import { CHALLENGE_FORMAT_VERSION, type Challenge, type ChallengeLibrary } from '../core/model';
import type { DeepReadonly } from '../../DeepReadonly';
import {
	validateChallengeLibrary,
	validateReadableChallengeLibrary,
	type ValidationIssue
} from '../core/validation';
import { sanitizeChallengeLibraryData } from '../core/raw-sanitizer';
import {
	getChallengeFormat,
	isLegacyChallengeFormat,
	migrateChallengeFormat
} from '../migrations/format-migration';
import { LIBRARY_KEY, migrateDatabaseSchema, OBJECT_STORE_NAME } from './migrations';

const DATABASE_NAME = 'soulstone-challenge-library';
const DATABASE_VERSION = 2;

/** Invalid challenge-library data found at the persistence boundary. */
export class ChallengeLibraryValidationError extends Error {
	/** Detailed paths and reasons the supplied or stored library failed validation. */
	readonly issues: readonly ValidationIssue[];

	/**
	 * @param issues Validation issues associated with the invalid library.
	 */
	constructor(issues: readonly ValidationIssue[]) {
		super('Challenge library data is invalid.');
		this.name = 'ChallengeLibraryValidationError';
		this.issues = [...issues];
	}
}

/** Failure to access or update browser challenge-library storage. */
export class ChallengeLibraryStorageError extends Error {
	/** Underlying IndexedDB exception, when the browser provided one. */
	readonly cause: DOMException | null;

	/**
	 * @param message Human-readable description of the storage failure.
	 * @param cause Underlying IndexedDB exception, if available.
	 */
	constructor(message: string, cause: DOMException | null = null) {
		super(message);
		this.name = 'ChallengeLibraryStorageError';
		this.cause = cause;
	}
}

/** A saved library must be migrated before it can be used or replaced. */
export class ChallengeLibraryMigrationRequiredError extends Error {
	/** Original saved library, including unreadable records. */
	readonly source: unknown;

	/** @param source Original legacy library. */
	constructor(source: unknown) {
		super('The saved challenge library requires migration.');
		this.name = 'ChallengeLibraryMigrationRequiredError';
		this.source = source;
	}
}

/** An existing physical database schema must be upgraded before it can be used. */
export class ChallengeLibrarySchemaMigrationRequiredError extends Error {
	/** Physical schema version found in IndexedDB. */
	readonly schemaVersion: number;

	/** @param schemaVersion Physical schema version found in IndexedDB. */
	constructor(schemaVersion: number) {
		super('The saved challenge library storage requires a schema upgrade.');
		this.name = 'ChallengeLibrarySchemaMigrationRequiredError';
		this.schemaVersion = schemaVersion;
	}
}

function createEmptyChallengeLibrary(): ChallengeLibrary {
	return {
		formatVersion: CHALLENGE_FORMAT_VERSION,
		challenges: []
	};
}

function openDatabaseWithoutVersion(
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

async function openDatabase(indexedDbFactory: Readonly<IDBFactory>): Promise<IDBDatabase> {
	const opened = await openDatabaseWithoutVersion(indexedDbFactory);
	const { database, isNewDatabase } = opened;
	if (database.version > DATABASE_VERSION) {
		database.close();
		throw new ChallengeLibraryStorageError(
			'Challenge library storage uses a newer schema. Use a compatible app version.'
		);
	}
	if (database.version === DATABASE_VERSION) {
		database.onversionchange = () => database.close();
		return database;
	}
	const sourceVersion = database.version;
	database.close();
	if (!isNewDatabase) throw new ChallengeLibrarySchemaMigrationRequiredError(sourceVersion);

	const upgradedDatabase = await openVersionedDatabase(
		indexedDbFactory,
		sourceVersion,
		DATABASE_VERSION,
		'Opening challenge library storage was blocked.'
	);
	upgradedDatabase.onversionchange = () => upgradedDatabase.close();
	return upgradedDatabase;
}

async function readStoredLibraryValue(
	indexedDbFactory: Readonly<IDBFactory>
): Promise<Readonly<{ hasValue: boolean; value: unknown }>> {
	const database = await openDatabase(indexedDbFactory);
	try {
		return await readStoredLibraryValueFromDatabase(database);
	} finally {
		database.close();
	}
}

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

/**
 * Reads a stored value from its unchanged source schema before an upgrade.
 * @param schemaVersion Expected current database schema version.
 * @param indexedDbFactory IndexedDB factory; defaults to the browser's global factory.
 * @returns The raw saved library or `undefined` if the object store has no library.
 * @throws If the database schema changed or its stored library cannot be read.
 */
export async function readStoredChallengeLibraryForSchemaMigration(
	schemaVersion: number,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<unknown | undefined> {
	const { database, isNewDatabase } = await openDatabaseWithoutVersion(indexedDbFactory);
	try {
		if (isNewDatabase || database.version !== schemaVersion) {
			throw new ChallengeLibraryStorageError(
				'The challenge library schema changed before its backup. Retry the upgrade.'
			);
		}
		const storedLibrary = await readStoredLibraryValueFromDatabase(database);
		return storedLibrary.hasValue ? storedLibrary.value : undefined;
	} finally {
		database.close();
	}
}

/**
 * Applies the physical schema migrations for a previously observed database.
 * @param sourceVersion Physical schema version observed before the backup choice.
 * @param indexedDbFactory IndexedDB factory; defaults to the browser's global factory.
 * @returns A promise that resolves after the version-change transaction commits.
 * @throws If the database changed, the upgrade is blocked, or migration fails.
 */
export async function migrateStoredChallengeLibrarySchema(
	sourceVersion: number,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	if (sourceVersion <= 0 || sourceVersion >= DATABASE_VERSION) {
		throw new ChallengeLibraryStorageError('The saved library does not require a schema upgrade.');
	}
	const database = await openVersionedDatabase(
		indexedDbFactory,
		sourceVersion,
		DATABASE_VERSION,
		'Upgrading challenge library storage was blocked.'
	);
	database.close();
}

/** An unreadable challenge retained in browser storage but excluded from the editable library. */
export interface UnreadableChallenge {
	/** Original zero-based position in the saved library. */
	readonly index: number;
	/** Saved challenge name when it is a string, including an empty draft name. */
	readonly name?: string;
	/** Saved challenge identifier when it is a string. */
	readonly id?: string;
	/** Structural issues with paths referring to the original saved positions. */
	readonly issues: readonly ValidationIssue[];
}

/** Browser-library recovery result, separating editable records from unreadable diagnostics. */
export interface ChallengeLibraryLoadResult {
	/** Sanitized readable challenges, including those with repairable Setup errors. */
	readonly library: ChallengeLibrary;
	/** Unreadable records that remain stored until explicitly replaced by a whole-library operation. */
	readonly unreadableChallenges: readonly UnreadableChallenge[];
}

function getStoredChallenges(value: unknown): readonly unknown[] {
	const record =
		typeof value === 'object' && value !== null && !Array.isArray(value)
			? (value as Readonly<Record<string, unknown>>)
			: undefined;
	if (isLegacyChallengeFormat(value)) {
		if (!Array.isArray(record?.challenges)) {
			throw new ChallengeLibraryValidationError([
				{ path: '$.challenges', message: 'Expected an array.' }
			]);
		}
		throw new ChallengeLibraryMigrationRequiredError(value);
	}
	const result = validateReadableChallengeLibrary({
		formatVersion: record?.formatVersion,
		challenges: []
	});
	if (!result.isValid) {
		throw new ChallengeLibraryValidationError(
			result.issues.map((issue) =>
				issue.path === '$.formatVersion'
					? {
							...issue,
							message: 'Unsupported challenge library version. Use a compatible app version.'
						}
					: issue
			)
		);
	}
	if (!Array.isArray(record?.challenges)) {
		throw new ChallengeLibraryValidationError([
			{ path: '$.challenges', message: 'Expected an array.' }
		]);
	}
	return Array.from(record.challenges);
}

function recoverLibrary(value: unknown): ChallengeLibraryLoadResult {
	const savedChallenges = getStoredChallenges(value);
	const unreadableChallenges: UnreadableChallenge[] = [];
	let library = createEmptyChallengeLibrary();
	for (const [index, challenge] of savedChallenges.entries()) {
		const candidateIndex = library.challenges.length;
		const candidate = sanitizeChallengeLibraryData({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [challenge]
		});
		const sanitized = (candidate as Readonly<{ challenges: readonly unknown[] }>).challenges[0];
		const result = validateReadableChallengeLibrary({
			...library,
			challenges: [...library.challenges, sanitized]
		});
		if (result.isValid) {
			library = result.value;
		} else {
			const record =
				typeof challenge === 'object' && challenge !== null
					? (challenge as Readonly<Record<string, unknown>>)
					: undefined;
			unreadableChallenges.push({
				index,
				...(typeof record?.name === 'string' ? { name: record.name } : {}),
				...(typeof record?.id === 'string' ? { id: record.id } : {}),
				issues: result.issues.map((issue) => ({
					...issue,
					path: issue.path.replace(`$.challenges[${candidateIndex}]`, `$.challenges[${index}]`)
				}))
			});
		}
	}
	return { library, unreadableChallenges };
}

/**
 * Loads readable saved challenges independently and reports unreadable records without deleting them.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns Sanitized editable library and original-index diagnostics for unreadable challenges.
 * @throws {ChallengeLibraryStorageError} If IndexedDB cannot be accessed.
 * @throws {ChallengeLibraryValidationError} If the library envelope is malformed or its version unsupported.
 */
export async function loadChallengeLibraryWithDiagnostics(
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<ChallengeLibraryLoadResult> {
	const storedLibrary = await readStoredLibraryValue(indexedDbFactory);
	return storedLibrary.hasValue
		? recoverLibrary(storedLibrary.value)
		: { library: createEmptyChallengeLibrary(), unreadableChallenges: [] };
}

/**
 * Loads sanitized readable saved challenges, including drafts with Setup errors.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns The editable library, omitting unreadable entries; use the diagnostic loader to report them.
 * @throws {ChallengeLibraryStorageError} If IndexedDB cannot be opened, read, or closed successfully.
 * @throws {ChallengeLibraryValidationError} If the library envelope is malformed or its version unsupported.
 */
export async function loadChallengeLibrary(
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<ChallengeLibrary> {
	return (await loadChallengeLibraryWithDiagnostics(indexedDbFactory)).library;
}

/**
 * Validates and saves the supplied challenge library, replacing the stored library.
 * @param value Candidate library data to validate and persist.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns A promise that resolves when the replacement library has been saved.
 * @throws {ChallengeLibraryValidationError} If `value` does not match the library schema.
 * @throws {ChallengeLibraryStorageError} If IndexedDB cannot be opened or the write fails.
 */
export async function saveChallengeLibrary(
	value: unknown,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	const result = validateChallengeLibrary(value);
	if (!result.isValid) throw new ChallengeLibraryValidationError(result.issues);
	await writeStoredLibrary(result.value, indexedDbFactory);
}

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

function areStoredValuesEqual(
	left: unknown,
	right: unknown,
	leftSeen = new WeakMap<object, object>(),
	rightSeen = new WeakMap<object, object>()
): boolean {
	if (Object.is(left, right)) return true;
	if (typeof left !== 'object' || left === null || typeof right !== 'object' || right === null)
		return false;
	if (left instanceof Date || right instanceof Date) {
		return (
			left instanceof Date && right instanceof Date && Object.is(left.getTime(), right.getTime())
		);
	}
	if (Array.isArray(left) !== Array.isArray(right)) return false;
	if (
		!Array.isArray(left) &&
		(Object.getPrototypeOf(left) !== Object.prototype ||
			Object.getPrototypeOf(right) !== Object.prototype)
	)
		return false;
	const previousRight = leftSeen.get(left);
	const previousLeft = rightSeen.get(right);
	if (previousRight || previousLeft) return previousRight === right && previousLeft === left;
	leftSeen.set(left, right);
	rightSeen.set(right, left);
	const leftKeys = Object.keys(left);
	const rightKeys = Object.keys(right);
	if (leftKeys.length !== rightKeys.length) return false;
	if (Array.isArray(left) && Array.isArray(right) && left.length !== right.length) return false;
	return leftKeys.every(
		(key) =>
			Object.hasOwn(right, key) &&
			areStoredValuesEqual(Reflect.get(left, key), Reflect.get(right, key), leftSeen, rightSeen)
	);
}

/**
 * Migrates a previously observed legacy library in one guarded transaction.
 * @param source Original library observed before the backup choice.
 * @param indexedDbFactory IndexedDB factory; defaults to the browser's global factory.
 * @returns A promise that resolves after the migrated library has been committed.
 * @throws If migration fails, storage changes concurrently, or the write fails.
 */
export async function migrateStoredChallengeLibrary(
	source: unknown,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	if (getChallengeFormat(source) !== 'legacy') {
		throw new ChallengeLibraryStorageError('The saved library does not require migration.');
	}
	const migrated = migrateChallengeFormat(source);
	recoverLibrary(migrated);
	const database = await openDatabase(indexedDbFactory);
	try {
		await new Promise<void>((resolve, reject) => {
			const transaction = database.transaction(OBJECT_STORE_NAME, 'readwrite');
			const store = transaction.objectStore(OBJECT_STORE_NAME);
			const current = store.get(LIBRARY_KEY);
			current.onsuccess = () => {
				if (!areStoredValuesEqual(source, current.result)) {
					reject(
						new ChallengeLibraryStorageError(
							'The saved library changed or contains data that cannot be compared safely. Retry migration.'
						)
					);
					transaction.abort();
					return;
				}
				store.put(migrated, LIBRARY_KEY);
			};
			current.onerror = () =>
				reject(
					new ChallengeLibraryStorageError('Unable to read the challenge library.', current.error)
				);
			transaction.oncomplete = () => resolve();
			transaction.onerror = () =>
				reject(
					new ChallengeLibraryStorageError(
						'Unable to migrate the challenge library.',
						transaction.error
					)
				);
			transaction.onabort = () =>
				reject(
					new ChallengeLibraryStorageError(
						'Migrating the challenge library was aborted.',
						transaction.error
					)
				);
		});
	} finally {
		database.close();
	}
}

/**
 * Saves a challenge into the stored library, replacing any challenge with the same ID.
 * Setup-invalid drafts can be saved; unreadable existing records are retained unchanged.
 * @param challenge Challenge to add or replace.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns A promise that resolves when the updated library has been saved.
 * @throws {ChallengeLibraryValidationError} If the challenge is unreadable, identities conflict, or the saved envelope is unsupported.
 * @throws {ChallengeLibraryStorageError} If IndexedDB cannot be opened, read, or written.
 */
export async function saveChallengeToLibrary(
	challenge: DeepReadonly<Challenge>,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	await saveChallengesToLibrary([challenge], indexedDbFactory);
}

/**
 * Saves a batch of challenges in one write, replacing readable challenges with matching IDs.
 * Unrelated challenges, editable drafts, and unreadable raw records are preserved.
 * @param challenges Challenges to add or replace; all must have distinct identities.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns A promise that resolves after the entire batch has been saved.
 * @throws {ChallengeLibraryValidationError} If any challenge is unreadable, identities conflict, or the stored envelope is unsupported.
 * @throws {ChallengeLibraryStorageError} If storage cannot be accessed or the batch write fails.
 */
export async function saveChallengesToLibrary(
	challenges: DeepReadonly<readonly Challenge[]>,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	const storedLibrary = await readStoredLibraryValue(indexedDbFactory);
	const rawChallenges = storedLibrary.hasValue ? getStoredChallenges(storedLibrary.value) : [];
	const recovery = storedLibrary.hasValue
		? recoverLibrary(storedLibrary.value)
		: { library: createEmptyChallengeLibrary(), unreadableChallenges: [] };
	const ids = new Set(challenges.map(({ id }) => id.toLowerCase()));
	if (
		recovery.unreadableChallenges.some(
			(entry) =>
				entry.id !== undefined &&
				ids.has(entry.id.toLowerCase()) &&
				!recovery.library.challenges.some(
					(saved) => saved.id.toLowerCase() === entry.id?.toLowerCase()
				)
		)
	) {
		throw new ChallengeLibraryValidationError([
			{ path: '$.id', message: 'An unreadable saved challenge already uses this identifier.' }
		]);
	}
	const result = validateReadableChallengeLibrary(
		sanitizeChallengeLibraryData({
			formatVersion: CHALLENGE_FORMAT_VERSION,
			challenges: [
				...recovery.library.challenges.filter((saved) => !ids.has(saved.id.toLowerCase())),
				...challenges
			]
		})
	);
	if (!result.isValid) throw new ChallengeLibraryValidationError(result.issues);
	const readableById = new Map(
		result.value.challenges.map((saved) => [saved.id.toLowerCase(), saved])
	);
	const unreadableIndices = new Set(recovery.unreadableChallenges.map((entry) => entry.index));
	const retainedIds = new Set<string>();
	const mergedChallenges = rawChallenges.map((saved, index) => {
		if (unreadableIndices.has(index)) return saved;
		const savedId = (saved as Readonly<Challenge>).id.toLowerCase();
		retainedIds.add(savedId);
		return readableById.get(savedId);
	});
	for (const id of ids) {
		if (!retainedIds.has(id)) mergedChallenges.push(readableById.get(id));
	}
	await writeStoredLibrary(
		{ formatVersion: CHALLENGE_FORMAT_VERSION, challenges: mergedChallenges },
		indexedDbFactory
	);
}
