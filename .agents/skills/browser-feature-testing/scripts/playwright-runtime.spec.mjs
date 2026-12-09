import assert from 'node:assert/strict';
import { join } from 'node:path';
import test from 'node:test';
import {
	PLAYWRIGHT_VERSION,
	defaultCacheDirectory,
	findNpmCli,
	loadPlaywright
} from './playwright-runtime.mjs';

const cache = join('cache', 'pw');
const marker = join(cache, '.installed.json');
const playwrightEntry = join(cache, 'node_modules', 'playwright');

/** Builds fake file and process operations and records what loadPlaywright does with them. */
function createIo({ files = {}, npmCli = join('npm', 'npm-cli.js'), runResult } = {}) {
	const store = new Map(Object.entries(files));
	const calls = [];
	return {
		calls,
		store,
		io: {
			nodePath: 'node',
			findNpmCli: () => npmCli,
			exists: (path) => store.has(path),
			readText: (path) => store.get(path) ?? null,
			writeText: (path, text) => store.set(path, text),
			makeDirectory: (path) => calls.push(['mkdir', path]),
			run: (command, args, options) => {
				calls.push(['run', command, args, options.env.PLAYWRIGHT_BROWSERS_PATH]);
				return runResult ?? { status: 0, output: '' };
			},
			requireModule: (path) => ({ loadedFrom: path }),
			log: (message) => calls.push(['log', message])
		}
	};
}

test('the pinned version is a full release number', () => {
	assert.match(PLAYWRIGHT_VERSION, /^\d+\.\d+\.\d+$/);
});

test('defaultCacheDirectory prefers the environment override and otherwise uses the temp directory', () => {
	assert.equal(
		defaultCacheDirectory({ BROWSER_FEATURE_TESTING_CACHE: join('custom', 'dir') }, 'tmp'),
		join('custom', 'dir')
	);
	assert.equal(
		defaultCacheDirectory({}, 'tmp'),
		join('tmp', 'browser-feature-testing', `playwright-${PLAYWRIGHT_VERSION}`)
	);
});

test('loadPlaywright reuses a matching cache without running anything', () => {
	const { io, calls } = createIo({
		files: { [marker]: JSON.stringify({ version: PLAYWRIGHT_VERSION }) }
	});
	const env = {};

	const playwright = loadPlaywright({ cacheDirectory: cache, env, io });

	assert.deepEqual(playwright, { loadedFrom: join(playwrightEntry, 'index.js') });
	assert.deepEqual(
		calls.filter(([kind]) => kind === 'run'),
		[]
	);
	assert.equal(env.PLAYWRIGHT_BROWSERS_PATH, join(cache, 'browsers'));
});

test('loadPlaywright installs the pinned package and Chromium on a cache miss, in order', () => {
	const { io, calls, store } = createIo();
	const env = {};

	loadPlaywright({ cacheDirectory: cache, env, io });

	const browsers = join(cache, 'browsers');
	assert.deepEqual(calls[0], ['mkdir', cache]);
	assert.equal(calls[1][0], 'log');
	assert.match(calls[1][1], new RegExp(`Playwright ${PLAYWRIGHT_VERSION}`));
	assert.deepEqual(calls[2], [
		'run',
		'node',
		[
			join('npm', 'npm-cli.js'),
			'install',
			`playwright@${PLAYWRIGHT_VERSION}`,
			'--prefix',
			cache,
			'--ignore-scripts',
			'--no-audit',
			'--no-fund',
			'--loglevel=error'
		],
		browsers
	]);
	assert.deepEqual(calls[3], [
		'run',
		'node',
		[join(playwrightEntry, 'cli.js'), 'install', 'chromium'],
		browsers
	]);
	assert.deepEqual(JSON.parse(store.get(marker)), { version: PLAYWRIGHT_VERSION });
});

test('loadPlaywright reinstalls when the cached version differs', () => {
	const { io, calls } = createIo({ files: { [marker]: JSON.stringify({ version: '0.0.1' }) } });

	loadPlaywright({ cacheDirectory: cache, env: {}, io });

	assert.equal(calls.filter(([kind]) => kind === 'run').length, 2);
});

test('loadPlaywright keeps a browsers path the user already set', () => {
	const { io, calls } = createIo();
	const env = { PLAYWRIGHT_BROWSERS_PATH: join('my', 'browsers') };

	loadPlaywright({ cacheDirectory: cache, env, io });

	assert.equal(env.PLAYWRIGHT_BROWSERS_PATH, join('my', 'browsers'));
	assert.equal(calls.find(([kind]) => kind === 'run')[3], join('my', 'browsers'));
});

test('loadPlaywright explains a failed install, writes no marker, and suggests other tools', () => {
	const { io, store } = createIo({
		runResult: { status: 1, output: 'first line\nnpm ERR! network\n' }
	});

	assert.throws(
		() => loadPlaywright({ cacheDirectory: cache, env: {}, io }),
		(error) => {
			assert.match(error.message, /Could not install Playwright/);
			assert.match(error.message, /npm ERR! network/);
			assert.match(error.message, /any other browser tool/);
			assert.match(error.message, new RegExp(`playwright@${PLAYWRIGHT_VERSION}`));
			return true;
		}
	);
	assert.equal(store.has(marker), false);
});

test('loadPlaywright reports a missing npm with the manual install commands', () => {
	const { io } = createIo({ npmCli: null });

	assert.throws(
		() => loadPlaywright({ cacheDirectory: cache, env: {}, io }),
		/Could not find npm next to Node.*install --prefix/s
	);
});

test('findNpmCli prefers npm_execpath, then the npm bundled next to node', () => {
	const bundled = join('node-dir', 'node_modules', 'npm', 'bin', 'npm-cli.js');
	const unixBundled = join('node-dir', '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js');
	const fromEnv = join('elsewhere', 'npm-cli.js');

	assert.equal(
		findNpmCli({
			env: { npm_execpath: fromEnv },
			nodePath: join('node-dir', 'node'),
			exists: (path) => [fromEnv, bundled].includes(path)
		}),
		fromEnv
	);
	assert.equal(
		findNpmCli({
			env: { npm_execpath: join('elsewhere', 'pnpm.cjs') },
			nodePath: join('node-dir', 'node'),
			exists: (path) => path === bundled
		}),
		bundled
	);
	assert.equal(
		findNpmCli({
			env: {},
			nodePath: join('node-dir', 'node'),
			exists: (path) => path === unixBundled
		}),
		unixBundled
	);
	assert.equal(
		findNpmCli({ env: {}, nodePath: join('node-dir', 'node'), exists: () => false }),
		null
	);
});
