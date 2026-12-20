import type { DeepReadonly } from '#lib/common';
import type { Challenge } from '#lib/data';
import type LiveSessionCredential from './live-session-credential';
import type LiveSessionDescriptor from './live-session-descriptor';
import updateLiveSession from './update-live-session';

/**
 * Reconnects to an active session using its saved DM credential.
 *
 * @param credential Session identifier and reconnect token.
 * @param challenge Current challenge snapshot to project into viewer data.
 * @returns Public details for the resumed session.
 */
async function resumeLiveSession(
	credential: DeepReadonly<LiveSessionCredential>,
	challenge: DeepReadonly<Challenge>
): Promise<LiveSessionDescriptor> {
	return updateLiveSession(credential, challenge);
}

export default resumeLiveSession;
