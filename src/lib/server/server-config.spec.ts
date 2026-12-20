import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmdirSync,
	unlinkSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import loadServerConfig from './load-server-config';
import resolveServerConfigPath from './resolve-server-config-path';

vi.mock('node:fs', async (importOriginal) => {
	const actual = await importOriginal<typeof import('node:fs')>();
	return { ...actual, readFileSync: vi.fn(actual.readFileSync) };
});

let configDirectory: string;
let configPath: string;

afterEach(() => {
	if (!configDirectory) return;
	if (existsSync(configPath)) unlinkSync(configPath);
	rmdirSync(configDirectory);
	configDirectory = '';
	configPath = '';
});

function createConfigFile(content: string): string {
	configDirectory = mkdtempSync(join(tmpdir(), 'soulstone-server-config-'));
	configPath = join(configDirectory, 'server.json');
	writeFileSync(configPath, content);
	return configPath;
}

describe('loadServerConfig', () => {
	it('uses default limits when the configuration file is absent', () => {
		configDirectory = mkdtempSync(join(tmpdir(), 'soulstone-server-config-'));
		configPath = join(configDirectory, 'server.json');

		expect(loadServerConfig(configPath)).toEqual({
			maxActiveSessions: 100,
			maxViewerConnectionsPerSession: 100,
			sessionInactivityTimeoutMs: 21_600_000,
			maxRetainedLogSizeBytes: 1_000_000_000,
			logDirectory: '/app/logs'
		});
	});

	it('loads configured limits and log directory', () => {
		const configPath = createConfigFile(
			JSON.stringify({
				maxActiveSessions: 12,
				maxViewerConnectionsPerSession: 8,
				sessionInactivityTimeoutMs: 60_000,
				maxRetainedLogSizeBytes: 500_000,
				logDirectory: '/var/log/soulstone'
			})
		);

		expect(loadServerConfig(configPath)).toEqual({
			maxActiveSessions: 12,
			maxViewerConnectionsPerSession: 8,
			sessionInactivityTimeoutMs: 60_000,
			maxRetainedLogSizeBytes: 500_000,
			logDirectory: resolve('/var/log/soulstone')
		});
	});

	it('uses defaults for omitted limits and log directory', () => {
		const configPath = createConfigFile('{}');

		expect(loadServerConfig(configPath)).toEqual({
			maxActiveSessions: 100,
			maxViewerConnectionsPerSession: 100,
			sessionInactivityTimeoutMs: 21_600_000,
			maxRetainedLogSizeBytes: 1_000_000_000,
			logDirectory: '/app/logs'
		});
	});

	it('resolves a relative log directory against the configuration file directory', () => {
		const configPath = createConfigFile(JSON.stringify({ logDirectory: '../logs' }));

		expect(loadServerConfig(configPath).logDirectory).toBe(join(configDirectory, '..', 'logs'));
	});

	it.each([[''], [null], [12], [['logs']]])('rejects invalid logDirectory value: %j', (value) => {
		const configPath = createConfigFile(JSON.stringify({ logDirectory: value }));

		expect(() => loadServerConfig(configPath)).toThrow('logDirectory must be a non-empty string.');
	});

	it('keeps the repository configuration pointing at /app/logs inside the container', () => {
		const repositoryConfig = JSON.parse(readFileSync('data/config/server.json', 'utf8')) as {
			logDirectory?: unknown;
		};

		expect(repositoryConfig.logDirectory).toBe('../logs');
		expect(posix.join('/app/config', String(repositoryConfig.logDirectory))).toBe('/app/logs');
	});

	it('rejects malformed configuration JSON', () => {
		const configPath = createConfigFile('{');

		expect(() => loadServerConfig(configPath)).toThrow(
			'The server configuration file is not valid JSON.'
		);
	});

	it.each([['[]'], ['null'], ['12'], ['"text"'], ['true']])(
		'rejects non-object configuration JSON: %s',
		(content) => {
			const configPath = createConfigFile(content);

			expect(() => loadServerConfig(configPath)).toThrow(
				'The server configuration must be a JSON object.'
			);
		}
	);

	it('rejects a configuration file that cannot be read because of permissions', () => {
		const configPath = createConfigFile('{}');
		const permissionError = Object.assign(new Error('EACCES: permission denied'), {
			code: 'EACCES'
		});
		vi.mocked(readFileSync).mockImplementationOnce(() => {
			throw permissionError;
		});

		let thrown: unknown;
		try {
			loadServerConfig(configPath);
		} catch (error) {
			thrown = error;
		}

		expect(thrown).toBeInstanceOf(Error);
		expect((thrown as Error).message).toBe('Unable to read the server configuration file.');
		expect((thrown as Error).cause).toBe(permissionError);
	});

	it('rejects a configuration path that is not a readable file', () => {
		configDirectory = mkdtempSync(join(tmpdir(), 'soulstone-server-config-'));
		configPath = join(configDirectory, 'server.json');
		mkdirSync(configPath);

		expect(() => loadServerConfig(configPath)).toThrow(
			'Unable to read the server configuration file.'
		);

		rmdirSync(configPath);
	});

	it.each([
		['maxActiveSessions', null],
		['maxActiveSessions', -1],
		['maxActiveSessions', 1.5],
		['maxActiveSessions', Number.MAX_SAFE_INTEGER + 1],
		['maxActiveSessions', '12'],
		['maxViewerConnectionsPerSession', null],
		['maxViewerConnectionsPerSession', -1],
		['maxViewerConnectionsPerSession', 1.5],
		['maxViewerConnectionsPerSession', Number.MAX_SAFE_INTEGER + 1],
		['maxViewerConnectionsPerSession', '12'],
		['sessionInactivityTimeoutMs', null],
		['sessionInactivityTimeoutMs', -1],
		['sessionInactivityTimeoutMs', 1.5],
		['sessionInactivityTimeoutMs', Number.MAX_SAFE_INTEGER + 1],
		['sessionInactivityTimeoutMs', '12'],
		['maxRetainedLogSizeBytes', null],
		['maxRetainedLogSizeBytes', -1],
		['maxRetainedLogSizeBytes', 1.5],
		['maxRetainedLogSizeBytes', Number.MAX_SAFE_INTEGER + 1],
		['maxRetainedLogSizeBytes', '12']
	])('rejects invalid %s value: %s', (setting, value) => {
		const configPath = createConfigFile(JSON.stringify({ [setting]: value }));

		expect(() => loadServerConfig(configPath)).toThrow(
			`${setting} must be a non-negative safe integer.`
		);
	});
});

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
