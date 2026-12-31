import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import resolveServerConfigPath from './resolve-server-config-path';

describe('resolveServerConfigPath', () => {
	it('uses the mounted container configuration file by default', () => {
		expect(resolveServerConfigPath({})).toBe(resolve('/app/config/server.json'));
		expect(resolveServerConfigPath({ ['SOULSTONE_SERVER_CONFIG']: '' })).toBe(
			resolve('/app/config/server.json')
		);
	});

	it('uses SOULSTONE_SERVER_CONFIG when it is set, resolved against the working directory', () => {
		expect(resolveServerConfigPath({ ['SOULSTONE_SERVER_CONFIG']: '/etc/soulstone.json' })).toBe(
			resolve('/etc/soulstone.json')
		);
		expect(
			resolveServerConfigPath({ ['SOULSTONE_SERVER_CONFIG']: 'data/config/server.json' })
		).toBe(join(process.cwd(), 'data', 'config', 'server.json'));
	});
});
