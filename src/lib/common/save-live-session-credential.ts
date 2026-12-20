import type { DeepReadonly } from '#lib/common';
import type LiveSessionCredential from './live-session-credential';
import withLiveSessionCredentialObjectStore from './with-live-session-credential-object-store';

/**
 * Saves DM reconnect information separately from the challenge library.
 *
 * @param credential Session identifier, challenge identifier, and reconnect token.
 * @param indexedDbFactory IndexedDB factory; defaults to the browser's global factory.
 * @returns A promise that resolves after the credential has been stored.
 */
async function saveLiveSessionCredential(
	credential: DeepReadonly<LiveSessionCredential>,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	await withLiveSessionCredentialObjectStore(
		indexedDbFactory,
		'readwrite',
		{ kind: 'save', credential },
		'save session credentials'
	);
}

export default saveLiveSessionCredential;
