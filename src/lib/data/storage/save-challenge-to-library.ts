import type { Challenge } from '../challenge-library';
import type { DeepReadonly } from '#lib/common';
import saveChallengesToLibrary from './save-challenges-to-library';

/**
 * Saves a challenge into the stored library, replacing any challenge with the same ID.
 * Setup-invalid drafts can be saved; unreadable existing records are retained unchanged.
 * @param challenge Challenge to add or replace.
 * @param indexedDbFactory IndexedDB factory used for storage; defaults to the browser's global factory.
 * @returns A promise that resolves when the updated library has been saved.
 * @throws {ChallengeLibraryValidationError} If the challenge is unreadable, identities conflict, or the saved envelope is unsupported.
 * @throws {ChallengeLibraryStorageError} If IndexedDB cannot be opened, read, or written.
 */
async function saveChallengeToLibrary(
	challenge: DeepReadonly<Challenge>,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	await saveChallengesToLibrary([challenge], indexedDbFactory);
}

export default saveChallengeToLibrary;
