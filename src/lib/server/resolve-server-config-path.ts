import { resolve } from 'node:path';

const DEFAULT_SERVER_CONFIG_PATH = '/app/config/server.json';

function resolveServerConfigPath(env: NodeJS.ProcessEnv = process.env): string {
	return resolve(env['SOULSTONE_SERVER_CONFIG'] || DEFAULT_SERVER_CONFIG_PATH);
}

export default resolveServerConfigPath;
