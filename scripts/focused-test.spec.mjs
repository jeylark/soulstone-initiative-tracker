import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const script = fileURLToPath(new URL('./focused-test.mjs', import.meta.url));
const playwright = pathToFileURL(
	fileURLToPath(new URL('../node_modules/@playwright/test/index.mjs', import.meta.url))
).href;
const environment = { ...process.env, FORCE_COLOR: '0' };
delete environment.NODE_TEST_CONTEXT;
delete environment.CI;

async function fixture(run) {
	const directory = await mkdtemp(join(tmpdir(), 'focused-test-spec-'));
	try {
		await run(directory);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}

function run(directory, ...args) {
	return spawnSync(process.execPath, [script, ...args], {
		encoding: 'utf8',
		env: { ...environment, TMPDIR: directory, TMP: directory, TEMP: directory },
		timeout: 60000
	});
}

function logPath(output) {
	const match = output.match(/^Full test output: (.+)$/m);
	assert.ok(match, output);
	return match[1].trim();
}

test('bounds real Node failures while retaining identities, Unicode and complete diagnostics', async () => {
	await fixture(async (directory) => {
		const spec = join(directory, 'node.spec.mjs');
		await writeFile(
			spec,
			`import test from 'node:test';
import assert from 'node:assert/strict';
test('first failure', () => { console.log('stdout marker é'); console.error('stderr marker'); assert.equal('é${'x'.repeat(50000)}', 'expected'); });
test('second failure', async () => { throw new Error('second diagnostic', { cause: new Error('nested cause') }); });
`
		);
		const result = run(directory, 'node', spec);
		assert.equal(result.status, 1, result.stderr);
		const output = result.stdout + result.stderr;
		assert.match(output, /first failure/);
		assert.match(output, /second failure/);
		assert.match(output, /second diagnostic/);
		assert.match(output, /é/);
		assert.ok(output.isWellFormed());
		assert.match(output, /truncated/i);
		assert.ok(output.length < 20000, `unexpected console size: ${output.length}`);
		const full = await readFile(logPath(output), 'utf8');
		assert.ok(full.includes('é' + 'x'.repeat(1000)));
		assert.match(full, /stdout marker/);
		assert.match(full, /stderr marker/);
		assert.match(full, /nested cause/);
	});
});

test('preserves short failures and exit status', async () => {
	await fixture(async (directory) => {
		const spec = join(directory, 'short.spec.mjs');
		await writeFile(
			spec,
			"import test from 'node:test'; test('short', () => { throw Error('short error'); });"
		);
		const result = run(directory, 'node', spec);
		assert.equal(result.status, 1, result.stderr);
		const output = result.stdout + result.stderr;
		const full = await readFile(logPath(output), 'utf8');
		assert.ok(output.includes(full), output);
		assert.doesNotMatch(output, /truncated/i);
	});
});

test('propagates a runner option error and its exit code', async () => {
	await fixture(async (directory) => {
		const direct = spawnSync(process.execPath, ['--test', '--not-a-valid-node-option'], {
			encoding: 'utf8',
			env: environment
		});
		const result = run(directory, 'node', '--not-a-valid-node-option');
		assert.notEqual(direct.status, 0);
		assert.equal(result.status, direct.status);
		const full = await readFile(logPath(result.stdout + result.stderr), 'utf8');
		assert.equal(full, direct.stderr);
	});
});

test('bounds multiline error payloads without hiding the failure summary', async () => {
	await fixture(async (directory) => {
		const spec = join(directory, 'multiline.spec.mjs');
		await writeFile(
			spec,
			`import test from 'node:test';
test('multiline failure', () => { throw new Error(Array.from({ length: 500 }, (_, index) => 'Error payload line ' + index).join('\\n')); });
`
		);
		const result = run(directory, 'node', spec);
		assert.equal(result.status, 1, result.stderr);
		const output = result.stdout + result.stderr;
		assert.match(output, /multiline failure/);
		assert.match(output, /fail 1/);
		assert.ok(output.length < 20000, `unexpected console size: ${output.length}`);
		const full = await readFile(logPath(output), 'utf8');
		assert.match(full, /Error payload line 499/);
		const tap = run(directory, 'node', '--test-reporter=tap', spec);
		assert.equal(tap.status, 1, tap.stderr);
		assert.match(tap.stdout, /not ok 1 - multiline failure/);
		assert.match(tap.stdout, /# fail 1/);
		assert.ok(tap.stdout.length < 20000);
	});
});

test('bounds actual Vitest assertion output and keeps the full log', async () => {
	await fixture(async (directory) => {
		const spec = join(directory, 'large.test.js');
		await writeFile(
			spec,
			`import { test, expect } from '${pathToFileURL(fileURLToPath(new URL('../node_modules/vitest/dist/index.js', import.meta.url))).href}';
test('vitest oversized assertion', () => expect('λ${'v'.repeat(50000)}').toBe('expected'));
`
		);
		const result = run(directory, 'vitest', '--root', directory, spec, '--no-color');
		assert.equal(result.status, 1, result.stderr);
		const output = result.stdout + result.stderr;
		assert.match(output, /vitest oversized assertion/);
		assert.match(output, /truncated/i);
		assert.ok(output.length < 20000, `unexpected console size: ${output.length}`);
		const full = await readFile(logPath(output), 'utf8');
		assert.ok(full.includes('λ' + 'v'.repeat(10000)));
	});
});

test('bounds a real Testing Library DOM failure', async () => {
	await fixture(async (directory) => {
		const spec = join(directory, 'dom.test.js');
		const vitest = pathToFileURL(
			fileURLToPath(new URL('../node_modules/vitest/dist/index.js', import.meta.url))
		).href;
		const testingLibrary = pathToFileURL(
			fileURLToPath(new URL('../node_modules/@testing-library/dom/dist/index.js', import.meta.url))
		).href;
		await writeFile(
			spec,
			`import { test } from '${vitest}';
import { getByRole } from '${testingLibrary}';
test('missing heading in large DOM', () => {
  process.env.DEBUG_PRINT_LIMIT = '100000';
  document.body.innerHTML = Array.from({ length: 600 }, (_, i) => '<div>visible marker ' + i + '</div>').join('');
  getByRole(document.body, 'heading', { name: 'Missing heading' });
});`
		);
		const result = run(
			directory,
			'vitest',
			'--root',
			directory,
			spec,
			'--environment=jsdom',
			'--no-color'
		);
		assert.equal(result.status, 1, result.stderr);
		const output = result.stdout + result.stderr;
		assert.match(output, /missing heading in large DOM/);
		assert.match(output, /truncated/i);
		assert.ok(output.length < 20000, `unexpected console size: ${output.length}`);
		const full = await readFile(logPath(output), 'utf8');
		assert.match(full, /visible marker 400/);
	});
});

test('isolates overlapping Playwright runs and retains failure artifacts', async () => {
	await fixture(async (directory) => {
		const spec = join(directory, 'failure.spec.mjs');
		const config = join(directory, 'playwright.config.mjs');
		await writeFile(
			config,
			`export default { testDir: ${JSON.stringify(directory)}, testMatch: '**/*.spec.mjs', reporter: 'list' };`
		);
		await writeFile(
			spec,
			`import { test } from '${playwright}';
import { writeFile } from 'node:fs/promises';
test('artifact failure', async ({}, info) => {
  await writeFile(info.outputPath('evidence.txt'), 'retained');
  await new Promise(resolve => setTimeout(resolve, 600));
  throw new Error('playwright failure ' + 'p'.repeat(50000));
});`
		);
		const execute = () =>
			new Promise((resolve, reject) => {
				const child = spawn(
					process.execPath,
					[script, 'playwright', '--config', config, '--workers=1'],
					{ env: { ...environment, TMPDIR: directory, TMP: directory, TEMP: directory } }
				);
				let output = '';
				child.stdout.setEncoding('utf8').on('data', (chunk) => (output += chunk));
				child.stderr.setEncoding('utf8').on('data', (chunk) => (output += chunk));
				child.on('error', reject);
				child.on('close', (status) => resolve({ status, output }));
			});
		const results = await Promise.all([execute(), execute()]);
		const directories = results.map(({ status, output }) => {
			assert.equal(status, 1, output);
			assert.match(output, /artifact failure/);
			assert.match(output, /truncated/i);
			assert.ok(output.length < 20000, `unexpected console size: ${output.length}`);
			const match = output.match(/^Playwright artifacts: (.+)$/m);
			assert.ok(match, output);
			return match[1].trim();
		});
		assert.notEqual(directories[0], directories[1]);
		for (const { output } of results) {
			const full = await readFile(logPath(output), 'utf8');
			assert.ok(full.includes('playwright failure ' + 'p'.repeat(10000)));
		}
		for (const artifactDirectory of directories) {
			const [testDirectory] = (await readdir(artifactDirectory, { withFileTypes: true }))
				.filter((entry) => entry.isDirectory())
				.map((entry) => entry.name);
			assert.equal(
				await readFile(join(artifactDirectory, testDirectory, 'evidence.txt'), 'utf8'),
				'retained'
			);
		}
		const explicitDirectory = join(directory, 'explicit-output');
		const explicit = run(
			directory,
			'playwright',
			'--config',
			config,
			'--workers=1',
			`--output=${explicitDirectory}`
		);
		assert.equal(explicit.status, 1, explicit.stderr);
		assert.equal(
			explicit.stdout.match(/^Playwright artifacts: (.+)$/m)?.[1].trim(),
			explicitDirectory
		);
	});
});
