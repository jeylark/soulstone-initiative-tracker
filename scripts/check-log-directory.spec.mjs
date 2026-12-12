import assert from 'node:assert/strict';
import test from 'node:test';
import {
	buildRunArguments,
	findFailureProblems,
	findRotationProblems,
	scenarios
} from './check-log-directory.mjs';

const unwritableError = "EACCES: permission denied, open '/app/logs/diagnostics.jsonl'";

test('buildRunArguments mounts the log tmpfs and the read-only config directory', () => {
	const runArguments = buildRunArguments({
		containerName: 'check',
		image: 'image',
		logTmpfs: '/app/logs:mode=0755',
		configDirectory: '/tmp/config'
	});

	assert.deepEqual(runArguments, [
		'run',
		'--detach',
		'--name',
		'check',
		'--publish',
		'127.0.0.1::3000',
		'--tmpfs',
		'/app/logs:mode=0755',
		'--volume',
		'/tmp/config:/app/config:ro',
		'image'
	]);
});

test('buildRunArguments adds no mounts when none are requested', () => {
	const runArguments = buildRunArguments({ containerName: 'check', image: 'image' });

	assert.equal(runArguments.includes('--tmpfs'), false);
	assert.equal(runArguments.includes('--volume'), false);
	assert.equal(runArguments.at(-1), 'image');
});

test('scenarios cover an unwritable directory, a missing mount, and bounded rotation', () => {
	assert.deepEqual(
		scenarios.map((scenario) => scenario.name),
		['unwritable-log-directory', 'unavailable-log-directory', 'bounded-rotation']
	);
	assert.equal(scenarios[1]?.logTmpfs, undefined);
});

test('findFailureProblems accepts a running container that returned 500 and logged the error', () => {
	const problems = findFailureProblems(
		{ status: 500, isRunning: true, logs: `Error: ${unwritableError}` },
		500,
		unwritableError
	);

	assert.deepEqual(problems, []);
});

test('findFailureProblems reports a wrong status, a stopped container, and a missing error', () => {
	const problems = findFailureProblems(
		{ status: 200, isRunning: false, logs: '' },
		500,
		unwritableError
	);

	assert.equal(problems.length, 3);
	assert.match(problems[0] ?? '', /Expected HTTP 500 but received 200/);
	assert.match(problems[1] ?? '', /keep running/);
	assert.match(problems[2] ?? '', /EACCES/);
});

test('findRotationProblems accepts rotated files within the limit', () => {
	const files = [
		{ name: 'diagnostics.jsonl', size: 400 },
		{ name: 'diagnostics.jsonl.1', size: 400 },
		{ name: 'diagnostics.jsonl.2', size: 400 }
	];

	assert.deepEqual(findRotationProblems({ statuses: [200, 200], files }, 3000, 200), []);
});

test('findRotationProblems reports an exceeded limit, missing archives, and failed requests', () => {
	const problems = findRotationProblems(
		{ statuses: [200, 500], files: [{ name: 'diagnostics.jsonl', size: 4000 }] },
		3000,
		200
	);

	assert.equal(problems.length, 3);
	assert.match(problems[0] ?? '', /got 500/);
	assert.match(problems[1] ?? '', /4000 bytes, above the 3000-byte limit/);
	assert.match(problems[2] ?? '', /diagnostics\.jsonl\.1/);
});

test('findRotationProblems reports more log files than the archive count allows', () => {
	const files = ['', '.1', '.2', '.3', '.4', '.5'].map((suffix) => ({
		name: `diagnostics.jsonl${suffix}`,
		size: 100
	}));

	const problems = findRotationProblems({ statuses: [200], files }, 3000, 200);

	assert.equal(problems.length, 1);
	assert.match(problems[0] ?? '', /at most 5 log files; found 6/);
});
