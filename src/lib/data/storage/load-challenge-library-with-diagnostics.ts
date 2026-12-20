import type ChallengeLibraryLoadResult from './challenge-library-load-result';
import createEmptyChallengeLibrary from './create-empty-challenge-library';
import readStoredLibraryValue from './read-stored-library-value';
import recoverLibrary from './recover-library';

/**
 * Loads readable saved challenges independently and reports unreadable records without deleting them.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns Sanitized editable library and original-index diagnostics for unreadable challenges.
 * @throws {ChallengeLibraryStorageError} If IndexedDB cannot be accessed.
 * @throws {ChallengeLibraryValidationError} If the library envelope is malformed or its version unsupported.
 */
async function loadChallengeLibraryWithDiagnostics(
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<ChallengeLibraryLoadResult> {
	const storedLibrary = await readStoredLibraryValue(indexedDbFactory);
	return storedLibrary.hasValue
		? recoverLibrary(storedLibrary.value)
		: { library: createEmptyChallengeLibrary(), unreadableChallenges: [] };
}

export default loadChallengeLibraryWithDiagnostics;
