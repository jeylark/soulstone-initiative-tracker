import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [runner, ...args] = process.argv.slice(2);
const commands = {
	node: ['--test'],
	vitest: [fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url)), 'run'],
	playwright: [
		fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url)),
		'test'
	]
};

if (!Object.hasOwn(commands, runner)) {
	console.error(
		'Usage: node scripts/focused-test.mjs <node|vitest|playwright> [runner arguments...]'
	);
	process.exit(1);
}

const directory = mkdtempSync(join(tmpdir(), 'focused-test-'));
const log = join(directory, 'output.log');
let artifacts;
if (runner === 'playwright') {
	const outputIndex = args.findIndex((arg) => arg === '--output' || arg.startsWith('--output='));
	if (outputIndex === -1) {
		artifacts = join(directory, 'playwright-artifacts');
		args.push('--output', artifacts);
	} else {
		const output =
			args[outputIndex] === '--output' ? args[outputIndex + 1] : args[outputIndex].slice(9);
		if (output && !output.startsWith('--')) artifacts = resolve(output);
	}
}

const fd = openSync(log, 'w');
let result;
try {
	result = spawnSync(process.execPath, [...commands[runner], ...args], {
		stdio: ['inherit', fd, fd]
	});
} finally {
	closeSync(fd);
}

const output = readFileSync(log, 'utf8');
const limit = 12000;
if (output.length <= limit) {
	process.stdout.write(output);
} else {
	const lines = output.split('\n');
	const selected = new Map();
	let remaining = 14000;
	const include = (index) => {
		if (selected.has(index)) return;
		let line = lines[index];
		if (line.length > 350) {
			let end = 350;
			if (/[\uD800-\uDBFF]/u.test(line[end - 1])) end--;
			line = `${line.slice(0, end)} [line truncated]`;
		}
		const cost = line.length + 30;
		if (cost > remaining) return;
		selected.set(index, line);
		remaining -= cost;
	};
	const summary =
		/^\s*(?:Test Files\b|Tests\b|Duration\b|ℹ\s|# (?:tests|pass|fail)\b|\d+ (?:failed|passed)\b)/u;
	lines.forEach((line, index) => {
		if (summary.test(line)) include(index);
	});
	const important = /^\s*(?:[✖×❯]|FAIL\b|test at\b|not ok \d+|\d+\)\s)/u;
	lines.forEach((line, index) => {
		if (important.test(line)) include(index);
	});
	for (let index = 0; index < Math.min(12, lines.length); index++) include(index);
	for (let index = Math.max(0, lines.length - 12); index < lines.length; index++) include(index);
	lines.forEach((line, index) => {
		if (/^\s*(?:Assertion)?Error\b/u.test(line)) include(index);
	});
	lines.forEach((line, index) => {
		if (/^\s*[+-] /u.test(line)) include(index);
	});
	let previous = -1;
	for (const [index, line] of [...selected].sort(([first], [second]) => first - second)) {
		if (index > previous + 1) console.log('[test output truncated]');
		console.log(line);
		previous = index;
	}
	console.log('[test output truncated; see full log]');
}
if (output && !output.endsWith('\n')) console.log();
console.log(`Full test output: ${log}`);
if (result.error) console.error(`Could not start ${runner}: ${result.error.message}`);
if (result.signal) console.error(`${runner} terminated by signal ${result.signal}`);
if ((result.status !== 0 || result.error) && artifacts) {
	console.log(`Playwright artifacts: ${artifacts}`);
}
process.exitCode = result.status ?? 1;
