import { validateChallengeLibrary } from '../challenge-library';
import ChallengeLibraryValidationError from './challenge-library-validation-error';
import writeStoredLibrary from './write-stored-library';

/**
 * Validates and saves the supplied challenge library, replacing the stored library.
 * @param value Candidate library data to validate and persist.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns A promise that resolves when the replacement library has been saved.
 * @throws {ChallengeLibraryValidationError} If `value` does not match the library schema.
 * @throws {ChallengeLibraryStorageError} If IndexedDB cannot be opened or the write fails.
 */
async function saveChallengeLibrary(
	value: unknown,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	const result = validateChallengeLibrary(value);
	if (!result.isValid) throw new ChallengeLibraryValidationError(result.issues);
	await writeStoredLibrary(result.value, indexedDbFactory);
}

export default saveChallengeLibrary;
