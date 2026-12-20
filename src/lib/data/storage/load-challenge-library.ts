import type ChallengeLibrary from '../challenge-library';
import loadChallengeLibraryWithDiagnostics from './load-challenge-library-with-diagnostics';

/**
 * Loads sanitized readable saved challenges, including drafts with Setup errors.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns The editable library, omitting unreadable entries; use the diagnostic loader to report them.
 * @throws {ChallengeLibraryStorageError} If IndexedDB cannot be opened, read, or closed successfully.
 * @throws {ChallengeLibraryValidationError} If the library envelope is malformed or its version unsupported.
 */
async function loadChallengeLibrary(
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<ChallengeLibrary> {
	return (await loadChallengeLibraryWithDiagnostics(indexedDbFactory)).library;
}

export default loadChallengeLibrary;
