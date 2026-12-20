import withLiveSessionCredentialObjectStore from './with-live-session-credential-object-store';

/**
 * Removes the saved DM reconnect information for a challenge.
 *
 * @param challengeId Challenge identifier used as the credential key.
 * @param indexedDbFactory IndexedDB factory; defaults to the browser's global factory.
 */
async function deleteLiveSessionCredential(
	challengeId: string,
	indexedDbFactory: Readonly<IDBFactory> = globalThis.indexedDB
): Promise<void> {
	await withLiveSessionCredentialObjectStore(
		indexedDbFactory,
		'readwrite',
		{ kind: 'delete', challengeId },
		'remove session credentials'
	);
}

export default deleteLiveSessionCredential;
