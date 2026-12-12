import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_IMAGE = 'soulstone-initiative-tracker';
const MAX_ARCHIVED_LOG_FILES = 4;
const ROTATION_LIMIT_BYTES = 3000;
const ROTATION_REQUEST_COUNT = 40;
const STARTUP_TIMEOUT_MS = 30_000;

/**
 * Describes the Docker log-directory scenarios, in the order they run.
 *
 * Each scenario uses a `tmpfs` mount instead of a host directory, so the same checks run on
 * Linux, macOS, and Windows without `sudo`. The Container workflow runs equivalent checks
 * against host bind mounts.
 */
export const scenarios = [
	{
		name: 'unwritable-log-directory',
		title: 'A log directory that UID 1000 cannot write fails requests visibly',
		logTmpfs: '/app/logs:mode=0755',
		expectedStatus: 500,
		expectedError: "EACCES: permission denied, open '/app/logs/diagnostics.jsonl'"
	},
	{
		name: 'unavailable-log-directory',
		title: 'A missing log mount fails requests visibly',
		logTmpfs: undefined,
		expectedStatus: 500,
		expectedError: "EACCES: permission denied, mkdir '/app/logs'"
	},
	{
		name: 'bounded-rotation',
		title: 'A log directory owned by UID 1000 rotates within the size limit',
		logTmpfs: '/app/logs:uid=1000,gid=1000,mode=0755',
		maxRetainedLogSizeBytes: ROTATION_LIMIT_BYTES,
		requestCount: ROTATION_REQUEST_COUNT,
		expectedStatus: 200
	}
];

/**
 * Builds the `docker run` arguments for one scenario.
 *
 * @param {object} options Run options.
 * @param {string} options.containerName Unique container name.
 * @param {string} options.image Image to run.
 * @param {string | undefined} options.logTmpfs `tmpfs` mount specification for `/app/logs`, or undefined for no mount.
 * @param {string | undefined} options.configDirectory Host directory to mount read-only at `/app/config`.
 * @returns {string[]} Arguments for `docker`.
 */
export function buildRunArguments({ containerName, image, logTmpfs, configDirectory }) {
	return [
		'run',
		'--detach',
		'--name',
		containerName,
		'--publish',
		'127.0.0.1::3000',
		...(logTmpfs === undefined ? [] : ['--tmpfs', logTmpfs]),
		...(configDirectory === undefined ? [] : ['--volume', `${configDirectory}:/app/config:ro`]),
		image
	];
}

/**
 * Lists the problems in the result of a scenario where logging must fail visibly.
 *
 * @param {object} result Observed container behavior.
 * @param {number} result.status HTTP status of a request.
 * @param {boolean} result.isRunning Whether the container is still running.
 * @param {string} result.logs Combined container output.
 * @param {number} expectedStatus Expected HTTP status.
 * @param {string} expectedError Error text that must appear in the container output.
 * @returns {string[]} Descriptions of failed expectations; empty when the scenario passes.
 */
export function findFailureProblems({ status, isRunning, logs }, expectedStatus, expectedError) {
	const problems = [];
	if (status !== expectedStatus) {
		problems.push(`Expected HTTP ${expectedStatus} but received ${status}.`);
	}
	if (!isRunning) problems.push('Expected the container to keep running.');
	if (!logs.includes(expectedError)) {
		problems.push(`Expected the container output to contain: ${expectedError}`);
	}
	return problems;
}

/**
 * Lists the problems in the result of the bounded-rotation scenario.
 *
 * @param {object} result Observed rotation behavior.
 * @param {number[]} result.statuses HTTP status of every request.
 * @param {{ name: string, size: number }[]} result.files Files in the log directory.
 * @param {number} limitBytes Configured maximum retained log size.
 * @param {number} expectedStatus Expected HTTP status of every request.
 * @returns {string[]} Descriptions of failed expectations; empty when the scenario passes.
 */
export function findRotationProblems({ statuses, files }, limitBytes, expectedStatus) {
	const problems = [];
	const unexpected = statuses.filter((status) => status !== expectedStatus);
	if (unexpected.length > 0) {
		problems.push(
			`Expected HTTP ${expectedStatus} for every request; got ${unexpected.join(', ')}.`
		);
	}

	const totalSize = files.reduce((size, file) => size + file.size, 0);
	if (totalSize > limitBytes) {
		problems.push(`Retained ${totalSize} bytes, above the ${limitBytes}-byte limit.`);
	}
	if (!files.some((file) => file.name === 'diagnostics.jsonl')) {
		problems.push('Expected an active diagnostics.jsonl.');
	}
	if (!files.some((file) => file.name === 'diagnostics.jsonl.1')) {
		problems.push('Expected at least one rotated archive, diagnostics.jsonl.1.');
	}
	if (files.length > MAX_ARCHIVED_LOG_FILES + 1) {
		problems.push(
			`Expected at most ${MAX_ARCHIVED_LOG_FILES + 1} log files; found ${files.length}.`
		);
	}
	return problems;
}

function docker(argumentsList) {
	const result = spawnSync('docker', argumentsList, { encoding: 'utf8' });
	if (result.error) throw result.error;
	return result;
}

async function waitForServer(baseUrl) {
	const deadline = Date.now() + STARTUP_TIMEOUT_MS;
	while (Date.now() < deadline) {
		try {
			await fetch(baseUrl);
			return;
		} catch {
			await new Promise((resolve) => setTimeout(resolve, 500));
		}
	}
	throw new Error(`The container did not accept connections within ${STARTUP_TIMEOUT_MS} ms.`);
}

async function runScenario(scenario, image) {
	const containerName = `log-directory-check-${scenario.name}-${process.pid}`;
	const scratchDirectory = mkdtempSync(join(tmpdir(), 'soulstone-log-directory-'));
	let configDirectory;
	if (scenario.maxRetainedLogSizeBytes !== undefined) {
		configDirectory = scratchDirectory;
		writeFileSync(
			join(configDirectory, 'server.json'),
			JSON.stringify({ maxRetainedLogSizeBytes: scenario.maxRetainedLogSizeBytes })
		);
	}

	try {
		const started = docker(
			buildRunArguments({ containerName, image, logTmpfs: scenario.logTmpfs, configDirectory })
		);
		if (started.status !== 0) throw new Error(started.stderr.trim());

		const published = docker(['port', containerName, '3000/tcp']).stdout.split('\n')[0]?.trim();
		const baseUrl = `http://${published}/`;
		await waitForServer(baseUrl);

		if (scenario.requestCount === undefined) {
			const { status } = await fetch(baseUrl);
			const logs = docker(['logs', containerName]);
			const isRunning =
				docker(['inspect', '--format', '{{.State.Running}}', containerName]).stdout.trim() ===
				'true';
			return findFailureProblems(
				{ status, isRunning, logs: `${logs.stdout}${logs.stderr}` },
				scenario.expectedStatus,
				scenario.expectedError
			);
		}

		const statuses = [];
		for (let request = 0; request < scenario.requestCount; request += 1) {
			statuses.push((await fetch(baseUrl)).status);
		}
		const listing = docker([
			'exec',
			containerName,
			'node',
			'-e',
			"const fs = require('node:fs'); console.log(JSON.stringify(fs.readdirSync('/app/logs').map((name) => ({ name, size: fs.statSync('/app/logs/' + name).size }))))"
		]);
		if (listing.status !== 0) throw new Error(listing.stderr.trim());
		return findRotationProblems(
			{ statuses, files: JSON.parse(listing.stdout) },
			scenario.maxRetainedLogSizeBytes,
			scenario.expectedStatus
		);
	} finally {
		docker(['rm', '--force', containerName]);
		rmSync(scratchDirectory, { ['recursive']: true, ['force']: true });
	}
}

/**
 * Runs every scenario against an existing image and prints one line per scenario.
 *
 * @param {string[]} argumentsList Command-line arguments; `--image <name>` selects the image.
 * @returns {Promise<number>} The process exit code: 0 when every scenario passes.
 */
export async function main(argumentsList) {
	const imageIndex = argumentsList.indexOf('--image');
	const image = imageIndex === -1 ? DEFAULT_IMAGE : argumentsList[imageIndex + 1];
	if (!image) {
		console.error('Pass an image name after --image.');
		return 2;
	}

	const inspected = docker(['image', 'inspect', image]);
	if (inspected.status !== 0) {
		console.error(`The image "${image}" is not available. Build it with: docker compose build`);
		return 2;
	}

	let exitCode = 0;
	for (const scenario of scenarios) {
		const problems = await runScenario(scenario, image);
		console.log(`${problems.length === 0 ? 'PASS' : 'FAIL'}: ${scenario.title}`);
		for (const problem of problems) console.log(`  - ${problem}`);
		if (problems.length > 0) exitCode = 1;
	}
	return exitCode;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	process.exitCode = await main(process.argv.slice(2));
}
