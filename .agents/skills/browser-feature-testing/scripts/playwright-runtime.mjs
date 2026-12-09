/**
 * Resolves a pinned Playwright without adding it to the project. The package and Chromium are
 * installed once into a cache directory outside the repository and loaded from there.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

/** Playwright release the scripts are written and tested against. */
export const PLAYWRIGHT_VERSION = '1.65.2';

const MARKER_NAME = '.installed.json';
const ERROR_OUTPUT_LINES = 15;

/**
 * @typedef {object} RuntimeIo
 * @property {string} nodePath Path of the Node executable used for the install commands.
 * @property {(options: { env: NodeJS.ProcessEnv, nodePath: string }) => string | null} findNpmCli
 *   Locates `npm-cli.js`.
 * @property {(path: string) => boolean} exists Whether a file exists.
 * @property {(path: string) => string | null} readText Reads a text file, `null` when missing.
 * @property {(path: string, text: string) => void} writeText Writes a text file.
 * @property {(path: string) => void} makeDirectory Creates a directory and its parents.
 * @property {(command: string, args: string[], options: { env: NodeJS.ProcessEnv }) =>
 *   { status: number, output: string }} run Runs a command to completion.
 * @property {(path: string) => any} requireModule Loads a CommonJS module.
 * @property {(message: string) => void} log Reports progress.
 */

/**
 * @param {NodeJS.ProcessEnv} [env] Environment. `BROWSER_FEATURE_TESTING_CACHE` overrides the
 *   location.
 * @param {string} [tempDirectory] Base directory used when there is no override.
 * @returns {string} Cache directory for the pinned Playwright install.
 */
export function defaultCacheDirectory(env = process.env, tempDirectory = tmpdir()) {
	return (
		env.BROWSER_FEATURE_TESTING_CACHE ||
		join(tempDirectory, 'browser-feature-testing', `playwright-${PLAYWRIGHT_VERSION}`)
	);
}

/**
 * @param {{ env: NodeJS.ProcessEnv, nodePath: string, exists: (path: string) => boolean }} options
 *   Environment, Node executable path, and a file existence check.
 * @returns {string | null} Path of `npm-cli.js`: the one running this process when launched by
 *   npm, else the one bundled next to Node. `null` when neither exists.
 */
export function findNpmCli({ env, nodePath, exists }) {
	const candidates = [
		env.npm_execpath && /^npm-cli\.js$/.test(basename(env.npm_execpath)) ? env.npm_execpath : null,
		join(dirname(nodePath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
		join(dirname(nodePath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')
	];
	return candidates.find((candidate) => candidate && exists(candidate)) ?? null;
}

/** @returns {RuntimeIo} Operations backed by the real file system and processes. */
function defaultIo() {
	const require = createRequire(import.meta.url);
	return {
		nodePath: process.execPath,
		findNpmCli: ({ env, nodePath }) => findNpmCli({ env, nodePath, exists: existsSync }),
		exists: existsSync,
		readText: (path) => (existsSync(path) ? readFileSync(path, 'utf8') : null),
		writeText: (path, text) => writeFileSync(path, text),
		makeDirectory: (path) => mkdirSync(path, { recursive: true }),
		run: (command, args, { env }) => {
			const result = spawnSync(command, args, {
				env,
				encoding: 'utf8',
				stdio: ['ignore', 'pipe', 'pipe'],
				maxBuffer: 64 * 1024 * 1024
			});
			return {
				status: result.status ?? 1,
				output: `${result.stdout ?? ''}${result.stderr ?? ''}${result.error?.message ?? ''}`
			};
		},
		requireModule: (path) => require(path),
		log: (message) => console.error(message)
	};
}

/**
 * @param {string} cacheDirectory Cache directory.
 * @returns {string} Commands that install the same thing by hand.
 */
function manualInstructions(cacheDirectory) {
	return [
		`  npm install --prefix "${cacheDirectory}" playwright@${PLAYWRIGHT_VERSION} --ignore-scripts`,
		`  node "${join(cacheDirectory, 'node_modules', 'playwright', 'cli.js')}" install chromium`
	].join('\n');
}

/**
 * Loads the pinned Playwright, installing it and Chromium into the cache directory on first use.
 * Browsers live in `<cache>/browsers` unless `PLAYWRIGHT_BROWSERS_PATH` is already set, so
 * removing the cache directory removes everything that was installed.
 *
 * @param {object} [options] Options.
 * @param {string} [options.cacheDirectory] Where to keep the install.
 * @param {NodeJS.ProcessEnv} [options.env] Environment. `PLAYWRIGHT_BROWSERS_PATH` is set on it
 *   when absent, so the same value applies when the caller launches a browser.
 * @param {RuntimeIo} [options.io] File and process operations, replaceable in tests.
 * @returns {any} The Playwright module.
 * @throws {Error} With an actionable message when npm or the install is unavailable.
 */
export function loadPlaywright({
	cacheDirectory = defaultCacheDirectory(),
	env = process.env,
	io = defaultIo()
} = {}) {
	const packageDirectory = join(cacheDirectory, 'node_modules', 'playwright');
	const markerPath = join(cacheDirectory, MARKER_NAME);
	env.PLAYWRIGHT_BROWSERS_PATH ||= join(cacheDirectory, 'browsers');

	if (!isCurrent(io.readText(markerPath))) {
		install({ cacheDirectory, packageDirectory, markerPath, env, io });
	}
	return io.requireModule(join(packageDirectory, 'index.js'));
}

/**
 * @param {string | null} markerText Content of the install marker.
 * @returns {boolean} Whether the marker records the pinned version.
 */
function isCurrent(markerText) {
	if (!markerText) return false;
	try {
		return JSON.parse(markerText).version === PLAYWRIGHT_VERSION;
	} catch {
		return false;
	}
}

/**
 * @param {object} options Options.
 * @param {string} options.cacheDirectory Cache directory.
 * @param {string} options.packageDirectory Directory of the installed `playwright` package.
 * @param {string} options.markerPath Marker file written after a complete install.
 * @param {NodeJS.ProcessEnv} options.env Environment for the install commands.
 * @param {RuntimeIo} options.io File and process operations.
 * @returns {void}
 */
function install({ cacheDirectory, packageDirectory, markerPath, env, io }) {
	const npmCli = io.findNpmCli({ env, nodePath: io.nodePath });
	if (!npmCli) {
		throw new Error(
			`Could not find npm next to Node (${io.nodePath}). Install Playwright by hand, or use any other browser tool:\n${manualInstructions(cacheDirectory)}`
		);
	}

	io.makeDirectory(cacheDirectory);
	io.log(
		`Installing Playwright ${PLAYWRIGHT_VERSION} and Chromium into ${cacheDirectory} (first run only).`
	);
	const steps = [
		[
			npmCli,
			'install',
			`playwright@${PLAYWRIGHT_VERSION}`,
			'--prefix',
			cacheDirectory,
			'--ignore-scripts',
			'--no-audit',
			'--no-fund',
			'--loglevel=error'
		],
		[join(packageDirectory, 'cli.js'), 'install', 'chromium']
	];
	for (const args of steps) {
		const result = io.run(io.nodePath, args, { env });
		if (result.status !== 0) {
			const tail = result.output.trim().split(/\r?\n/).slice(-ERROR_OUTPUT_LINES).join('\n');
			throw new Error(
				`Could not install Playwright ${PLAYWRIGHT_VERSION} (exit ${result.status}).\n${tail}\nUse any other browser tool, or install by hand:\n${manualInstructions(cacheDirectory)}`
			);
		}
	}
	io.writeText(markerPath, JSON.stringify({ version: PLAYWRIGHT_VERSION }));
}
