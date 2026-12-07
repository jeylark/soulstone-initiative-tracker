/**
 * Starts the app under test for a browser run and stops it afterwards.
 *
 * A server that already answers at the base URL is reused and left running. Otherwise the start
 * command runs in a shell, the URL is polled until it answers, and `stop` ends the whole process
 * tree, including the child processes that dev servers spawn.
 */

import { spawn } from 'node:child_process';

const OUTPUT_LIMIT = 8192;
const OUTPUT_TAIL_LINES = 15;
const REACHABLE_TIMEOUT_MS = 2000;
const KILL_GRACE_MS = 1500;

/**
 * @typedef {object} ServerProcess
 * @property {number} pid Process ID of the shell running the command.
 * @property {() => string} output Recent output of the command.
 * @property {(callback: (code: number | null) => void) => void} onExit Registers an exit
 *   callback.
 */

/**
 * @typedef {object} ServerIo
 * @property {(url: string) => Promise<boolean>} isReachable Whether the URL answers with any
 *   HTTP response.
 * @property {(command: string, options: { cwd: string | undefined }) => ServerProcess}
 *   spawnShell Starts a command in a shell.
 * @property {(pid: number) => Promise<void>} killTree Ends a process and its children.
 * @property {(milliseconds: number) => Promise<void>} sleep Waits.
 * @property {() => number} now Current time in milliseconds.
 */

/** @returns {ServerIo} Operations backed by real HTTP requests and processes. */
function defaultIo() {
	return {
		isReachable: async (url) => {
			try {
				await fetch(url, { signal: AbortSignal.timeout(REACHABLE_TIMEOUT_MS) });
				return true;
			} catch {
				return false;
			}
		},
		spawnShell: (command, { cwd }) => {
			const child = spawn(command, {
				cwd,
				shell: true,
				stdio: ['ignore', 'pipe', 'pipe'],
				detached: process.platform !== 'win32',
				windowsHide: true
			});
			let output = '';
			const collect = (chunk) => {
				output = (output + chunk).slice(-OUTPUT_LIMIT);
			};
			child.stdout.on('data', collect);
			child.stderr.on('data', collect);
			return {
				pid: child.pid,
				output: () => output,
				onExit: (callback) => {
					child.once('exit', (code) => callback(code));
					child.once('error', (error) => {
						collect(`${error.message}\n`);
						callback(1);
					});
				}
			};
		},
		killTree: (pid) =>
			process.platform === 'win32'
				? new Promise((resolve) => {
						spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true })
							.once('close', () => resolve())
							.once('error', () => resolve());
					})
				: killProcessGroup(pid),
		sleep: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
		now: () => Date.now()
	};
}

/**
 * @param {number} pid Leader of a process group started detached.
 * @returns {Promise<void>} Resolves after the group received SIGTERM and, if needed, SIGKILL.
 */
async function killProcessGroup(pid) {
	for (const signal of ['SIGTERM', 'SIGKILL']) {
		try {
			process.kill(-pid, signal);
		} catch {
			return;
		}
		await new Promise((resolve) => setTimeout(resolve, KILL_GRACE_MS));
	}
}

/**
 * @param {string} output Command output.
 * @returns {string} The last lines, for error messages.
 */
function tailOf(output) {
	return output.trim().split(/\r?\n/).slice(-OUTPUT_TAIL_LINES).join('\n');
}

/**
 * Checks that something answers at the base URL, before any browser work starts.
 *
 * @param {object} options Options.
 * @param {string} options.baseUrl URL that should answer.
 * @param {ServerIo} [options.io] Network operations, replaceable in tests.
 * @returns {Promise<void>} Resolves when the URL answers.
 * @throws {Error} Naming the URL and how to react: start the app, or let the script start it.
 */
export async function assertServerReachable({ baseUrl, io = defaultIo() }) {
	if (await io.isReachable(baseUrl)) return;
	throw new Error(
		`Nothing answers at ${baseUrl}.\nStart the app and run this again, or let the script start it with --start "<command>", for example --start "npm run dev".`
	);
}

/**
 * Makes sure the app answers at the base URL, starting it when it does not.
 *
 * @param {object} options Options.
 * @param {string} options.command Shell command that starts the app, for example
 *   `npm run dev -- --port 5173`.
 * @param {string} options.baseUrl URL that answers once the app is ready.
 * @param {string} [options.cwd] Directory to run the command in.
 * @param {number} [options.timeoutMs] How long to wait for the URL to answer.
 * @param {number} [options.pollMs] Time between checks.
 * @param {ServerIo} [options.io] Process and network operations, replaceable in tests.
 * @returns {Promise<{ isReused: boolean, stop: () => Promise<void> }>} `isReused` is true when the
 *   app was already running. `stop` ends a server this call started, and does nothing for a
 *   reused one. It is safe to call more than once.
 * @throws {Error} When the command exits early or the URL does not answer in time. The process
 *   is stopped first, and the message includes the end of the command output.
 */
export async function startServer({
	command,
	baseUrl,
	cwd,
	timeoutMs = 60000,
	pollMs = 250,
	io = defaultIo()
}) {
	if (await io.isReachable(baseUrl)) return { isReused: true, stop: async () => {} };

	const child = io.spawnShell(command, { cwd });
	let exitCode = null;
	child.onExit((code) => {
		exitCode = code ?? 1;
	});

	let isStopped = false;
	const stop = async () => {
		if (isStopped) return;
		isStopped = true;
		if (exitCode === null) await io.killTree(child.pid);
	};

	const deadline = io.now() + timeoutMs;
	for (;;) {
		if (exitCode !== null) {
			isStopped = true;
			throw new Error(
				`The start command exited with code ${exitCode} before ${baseUrl} answered.\n${tailOf(child.output())}`
			);
		}
		if (await io.isReachable(baseUrl)) return { isReused: false, stop };
		if (io.now() >= deadline) {
			await stop();
			const seconds = timeoutMs / 1000;
			throw new Error(
				`The app did not answer at ${baseUrl} within ${seconds} second${seconds === 1 ? '' : 's'}.\n${tailOf(child.output())}`
			);
		}
		await io.sleep(pollMs);
	}
}
