import loadServerConfig from './load-server-config';
import InMemoryLiveSessionRegistry from './in-memory-live-session-registry';

/** Process-wide in-memory session registry used by the API routes. */
const liveSessionRegistry = new InMemoryLiveSessionRegistry(loadServerConfig());

export default liveSessionRegistry;
