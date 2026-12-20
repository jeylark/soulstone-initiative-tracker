import type LiveSessionCredential from './live-session-credential';
import LiveSessionCredentialStorageError from './live-session-credential-storage-error';
import withLiveSessionCredentialObjectStore from './with-live-session-credential-object-store';

/**
 * Loads the reconnect credential for a challenge, if one has been saved.
 *
 * @param challengeId Challenge identifier used as the credential key.
 * @param indexedDbFactory IndexedDB factory; defaults to the browser's global factory.
 * @returns The stored credential, or `undefined` if none exists.
 * @throws {LiveSessionCredentialStorageError} If credential storage cannot be read.
 */
async function loadLiveSessionCredential(
	challengeId: string,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<LiveSessionCredential | undefined> {
	const result = await withLiveSessionCredentialObjectStore(
		indexedDbFactory,
		'readonly',
		{ kind: 'get', challengeId },
		'read session credentials'
	);
	if (result === undefined) return undefined;
	if (
		typeof result !== 'object' ||
		result === null ||
		!('challengeId' in result) ||
		!('sessionId' in result) ||
		!('reconnectToken' in result) ||
		typeof result.challengeId !== 'string' ||
		typeof result.sessionId !== 'string' ||
		typeof result.reconnectToken !== 'string'
	) {
		throw new LiveSessionCredentialStorageError('Saved session credentials are invalid.');
	}
	return {
		challengeId: result.challengeId,
		sessionId: result.sessionId,
		reconnectToken: result.reconnectToken
	};
}

export default loadLiveSessionCredential;
