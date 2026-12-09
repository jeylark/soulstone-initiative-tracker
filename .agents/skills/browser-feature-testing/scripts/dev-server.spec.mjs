import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertServerReachable, startServer } from './dev-server.mjs';

/** Fake operations with a controllable clock, so no test waits or spawns a process. */
function createIo({ reachable = [], output = '' } = {}) {
	const calls = [];
	let clock = 0;
	let onExit = () => {};
	const answers = [...reachable];
	return {
		calls,
		exit: (code) => onExit(code),
		io: {
			isReachable: async (url) => {
				calls.push(['isReachable', url]);
				return answers.length > 1 ? answers.shift() : (answers[0] ?? false);
			},
			spawnShell: (command, options) => {
				calls.push(['spawn', command, options.cwd]);
				return {
					pid: 4321,
					output: () => output,
					onExit: (callback) => {
						onExit = callback;
					}
				};
			},
			killTree: async (pid) => {
				calls.push(['kill', pid]);
			},
			sleep: async (milliseconds) => {
				clock += milliseconds;
			},
			now: () => clock
		}
	};
}

const options = {
	command: 'npm run dev',
	cwd: 'app',
	baseUrl: 'http://localhost:5173',
	timeoutMs: 1000,
	pollMs: 100
};

test('startServer reuses a server that already answers and never stops it', async () => {
	const { io, calls } = createIo({ reachable: [true] });

	const server = await startServer({ ...options, io });
	await server.stop();

	assert.equal(server.isReused, true);
	assert.deepEqual(
		calls.filter(([kind]) => kind !== 'isReachable'),
		[]
	);
});

test('startServer starts the command in the directory and waits until the URL answers', async () => {
	const { io, calls } = createIo({ reachable: [false, false, false, true] });

	const server = await startServer({ ...options, io });

	assert.equal(server.isReused, false);
	assert.deepEqual(
		calls.filter(([kind]) => kind === 'spawn'),
		[['spawn', 'npm run dev', 'app']]
	);
	assert.equal(calls.filter(([kind]) => kind === 'isReachable').length, 4);
	assert.equal(
		calls.some(([kind]) => kind === 'kill'),
		false
	);
});

test('stop kills the process tree once, even when called repeatedly', async () => {
	const { io, calls } = createIo({ reachable: [false, true] });

	const server = await startServer({ ...options, io });
	await server.stop();
	await server.stop();

	assert.deepEqual(
		calls.filter(([kind]) => kind === 'kill'),
		[['kill', 4321]]
	);
});

test('startServer reports the command output when the process exits before the URL answers', async () => {
	const { io, calls, exit } = createIo({
		reachable: [false],
		output: 'line 1\nError: port 5173 is in use\n'
	});
	io.sleep = async () => exit(1);

	await assert.rejects(startServer({ ...options, io }), (error) => {
		assert.match(error.message, /exited with code 1 before http:\/\/localhost:5173 answered/);
		assert.match(error.message, /port 5173 is in use/);
		return true;
	});
	assert.equal(
		calls.some(([kind]) => kind === 'kill'),
		false
	);
});

test('startServer stops the process and explains a timeout', async () => {
	const { io, calls } = createIo({ reachable: [false], output: 'still compiling\n' });

	await assert.rejects(startServer({ ...options, io }), (error) => {
		assert.match(error.message, /did not answer at http:\/\/localhost:5173 within 1 second/);
		assert.match(error.message, /still compiling/);
		return true;
	});
	assert.deepEqual(
		calls.filter(([kind]) => kind === 'kill'),
		[['kill', 4321]]
	);
});

test('startServer starts a real process, waits for it, and stops it with its children', async () => {
	const directory = mkdtempSync(join(tmpdir(), 'dev-server-'));
	const script = join(directory, 'server.mjs');
	writeFileSync(
		script,
		"import { createServer } from 'node:http';\ncreateServer((request, response) => response.end('ok')).listen(Number(process.argv[2]), '127.0.0.1');\n"
	);
	const port = await new Promise((resolve) => {
		const probe = createServer().listen(0, '127.0.0.1', () => {
			const { port: free } = probe.address();
			probe.close(() => resolve(free));
		});
	});
	const baseUrl = `http://127.0.0.1:${port}`;
	const isUp = async () => {
		try {
			await fetch(baseUrl, { signal: AbortSignal.timeout(1000) });
			return true;
		} catch {
			return false;
		}
	};

	const server = await startServer({
		command: `"${process.execPath}" "${script}" ${port}`,
		cwd: directory,
		baseUrl,
		timeoutMs: 20000
	});
	try {
		assert.equal(server.isReused, false);
		assert.equal(await isUp(), true);
	} finally {
		await server.stop();
	}

	let isStillUp = true;
	for (let attempt = 0; attempt < 20 && isStillUp; attempt += 1) {
		isStillUp = await isUp();
		if (isStillUp) await new Promise((resolve) => setTimeout(resolve, 200));
	}
	assert.equal(isStillUp, false);
});

test('assertServerReachable accepts a server that answers', async () => {
	const { io } = createIo({ reachable: [true] });

	await assert.doesNotReject(assertServerReachable({ baseUrl: options.baseUrl, io }));
});

test('assertServerReachable tells the user how to react when nothing answers', async () => {
	const { io } = createIo({ reachable: [false] });

	await assert.rejects(assertServerReachable({ baseUrl: options.baseUrl, io }), (error) => {
		assert.match(error.message, /Nothing answers at http:\/\/localhost:5173/);
		assert.match(error.message, /Start the app and run this again/);
		assert.match(error.message, /--start "npm run dev"/);
		return true;
	});
});

test('the command line stops before launching a browser when the app is not running', async () => {
	const port = await new Promise((resolve) => {
		const probe = createServer().listen(0, '127.0.0.1', () => {
			const { port: free } = probe.address();
			probe.close(() => resolve(free));
		});
	});
	const script = fileURLToPath(new URL('./browser-check.mjs', import.meta.url));

	const result = await new Promise((resolve) => {
		execFile(
			process.execPath,
			[script, '--base-url', `http://127.0.0.1:${port}`, '--viewports', 'desktop'],
			{ encoding: 'utf8' },
			(error, stdout, stderr) => resolve({ status: error ? error.code : 0, stdout, stderr })
		);
	});

	assert.equal(result.status, 3);
	assert.match(result.stderr, /Nothing answers at http:\/\/127\.0\.0\.1:\d+/);
	assert.equal(result.stdout, '');
});
